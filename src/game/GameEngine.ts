import * as PIXI from 'pixi.js';
import { SYMBOL_CONFIG } from './symbols';
import type { SymbolType } from './symbols';
import { COLS, ROWS } from './types';
import type { Board, Cluster, Position } from './types';

// ─── Easing ─────────────────────────────────────────────────────────────────
const easeOutBounce = (t: number): number => {
  if (t < 1 / 2.75) return 7.5625 * t * t;
  if (t < 2 / 2.75) return 7.5625 * (t -= 1.5 / 2.75) * t + 0.75;
  if (t < 2.5 / 2.75) return 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375;
  return 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375;
};
const easeInQuad = (t: number): number => t * t;
const easeOutQuad = (t: number): number => 1 - (1 - t) * (1 - t);
const easeOutBack = (t: number): number => {
  const c = 1.70158 + 1;
  return 1 + c * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);
};
const linear = (t: number): number => t;

interface TweenTask {
  target: Record<string, number>;
  prop: string;
  from: number;
  to: number;
  elapsed: number;
  duration: number;
  ease: (t: number) => number;
  onComplete?: () => void;
}

// ─── Cell ────────────────────────────────────────────────────────────────────
interface Cell {
  container: PIXI.Container;
  bg: PIXI.Graphics;
  glowRing: PIXI.Graphics;
  sprite: PIXI.Sprite;
  label: PIXI.Text;
  subLabel: PIXI.Text;
  symbol: SymbolType | null;
  col: number;
  row: number;
  baseX: number;
  baseY: number;
}

export class GameEngine {
  private app!: PIXI.Application;
  private container!: HTMLElement;

  // Layers
  private bgLayer!: PIXI.Container;
  private frameLayer!: PIXI.Container;
  private boardLayer!: PIXI.Container;
  private fxLayer!: PIXI.Container;
  private uiLayer!: PIXI.Container;

  // Grid
  private cells: Cell[][] = []; // cells[col][row]
  private cellSize = 72;
  private cellGap = 5;
  private boardX = 0;
  private boardY = 0;

  // Tweens
  private tweens: TweenTask[] = [];

  // Sprite textures
  private textures: Partial<Record<SymbolType, PIXI.Texture>> = {};
  onLoadProgress?: (progress: number) => void;

  // Win overlay
  private winText!: PIXI.Text;
  private winBg!: PIXI.Graphics;
  private winContainer!: PIXI.Container;

  // Logo
  private logoText!: PIXI.Text;

  // Callbacks
  onReady?: () => void;
  onSpinAnimationDone?: () => void;
  onWinAnimationDone?: () => void;
  onCascadeDone?: () => void;

  async init(container: HTMLElement): Promise<void> {
    this.container = container;

    this.app = new PIXI.Application();
    await this.app.init({
      resizeTo: container,
      backgroundColor: 0x0a1628,
      antialias: true,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
    });

    container.appendChild(this.app.canvas as HTMLCanvasElement);

    // Load sprites
    await this.loadSprites();

    // Layers
    this.bgLayer    = new PIXI.Container();
    this.frameLayer = new PIXI.Container();
    this.boardLayer = new PIXI.Container();
    this.fxLayer    = new PIXI.Container();
    this.uiLayer    = new PIXI.Container();

    this.app.stage.addChild(this.bgLayer);
    this.app.stage.addChild(this.frameLayer);
    this.app.stage.addChild(this.boardLayer);
    this.app.stage.addChild(this.fxLayer);
    this.app.stage.addChild(this.uiLayer);

    this.computeLayout();
    this.drawBackground();
    this.drawFrame();
    this.drawRaccoon();
    this.createGrid();
    this.createWinOverlay();
    this.drawLogo();

    // Ticker
    this.app.ticker.add((ticker) => this.tick(ticker.deltaMS));

    // Resize
    window.addEventListener('resize', () => this.onResize());

    this.onReady?.();
  }

  // ─── Sprite loading ───────────────────────────────────────────────────────
  private async loadSprites(): Promise<void> {
    const symbols: SymbolType[] = ['10','J','Q','K','A','HAT','LURE','BAIT','ANCHOR','MARLIN','CLAM','SCATTER'];
    try {
      for (const sym of symbols) {
        PIXI.Assets.add({ alias: `sym_${sym}`, src: `/sprites/sym_${sym}.svg` });
      }
      await PIXI.Assets.load(
        symbols.map(s => `sym_${s}`),
        (p: number) => this.onLoadProgress?.(p)
      );
      for (const sym of symbols) {
        this.textures[sym] = PIXI.Assets.get(`sym_${sym}`);
      }
    } catch (e) {
      console.warn('[GameEngine] Sprite load failed, using placeholders:', e);
    }
  }

  // ─── Layout ───────────────────────────────────────────────────────────────
  private computeLayout(): void {
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    const isPortrait = h > w;

    // Reserve space for logo above the frame
    const logoReserve = Math.max(40, Math.floor(h * 0.07));

    // In portrait, use more of the width; in landscape, respect height
    const maxFromW = isPortrait ? w * 0.13  : w * 0.079;
    const maxFromH = isPortrait ? h * 0.085 : h * 0.118;
    this.cellSize = Math.floor(Math.min(maxFromW, maxFromH, 80));
    this.cellGap  = Math.max(3, Math.floor(this.cellSize * 0.06));

    const boardW = COLS * (this.cellSize + this.cellGap) - this.cellGap;
    const boardH = ROWS * (this.cellSize + this.cellGap) - this.cellGap;

    this.boardX = Math.floor((w - boardW) / 2);

    // Centre board vertically in the available space, biased down to leave room for logo above
    const framePad = Math.floor(this.cellSize * 0.35);
    const minBoardY = logoReserve + framePad + 4;
    const centeredY = Math.floor((h - boardH) / 2);
    this.boardY = Math.max(minBoardY, centeredY);
  }

  private onResize(): void {
    this.computeLayout();
    this.bgLayer.removeChildren();
    this.frameLayer.removeChildren();
    this.uiLayer.removeChildren();
    this.drawBackground();
    this.drawFrame();
    this.drawRaccoon();
    this.drawLogo();
    this.repositionGrid();
  }

  // Call this after mounting to handle DevTools responsive mode and initial render
  forceResize(): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w > 0 && h > 0) {
      this.app.renderer.resize(w, h);
      this.onResize();
    }
  }

  // ─── Background ───────────────────────────────────────────────────────────
  private drawBackground(): void {
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    const g = new PIXI.Graphics();

    // Sky gradient simulation with multiple rects
    const skyColors = [0x1a3a5c, 0x1e4a70, 0x235580, 0x2a6494];
    const skyH = h * 0.65;
    skyColors.forEach((c, i) => {
      g.rect(0, (skyH / skyColors.length) * i, w, skyH / skyColors.length + 1).fill(c);
    });

    // Water
    g.rect(0, skyH, w, h - skyH).fill(0x0d3d5c);

    // Water shimmer lines
    g.setStrokeStyle({ width: 1, color: 0x1a6080, alpha: 0.4 });
    for (let y = skyH + 8; y < h; y += 14) {
      g.moveTo(0, y).lineTo(w, y).stroke();
    }

    // Far hills
    g.fill({ color: 0x1a5c30, alpha: 0.7 });
    g.moveTo(0, skyH);
    g.bezierCurveTo(w * 0.15, skyH - h * 0.18, w * 0.35, skyH - h * 0.22, w * 0.5, skyH - h * 0.12);
    g.bezierCurveTo(w * 0.65, skyH - h * 0.05, w * 0.8, skyH - h * 0.2, w, skyH - h * 0.14);
    g.lineTo(w, skyH).lineTo(0, skyH).fill();

    // Near hills (darker)
    g.fill({ color: 0x145228, alpha: 0.9 });
    g.moveTo(0, skyH + h * 0.02);
    g.bezierCurveTo(w * 0.1, skyH - h * 0.08, w * 0.25, skyH - h * 0.14, w * 0.38, skyH - h * 0.04);
    g.bezierCurveTo(w * 0.5, skyH + h * 0.04, w * 0.65, skyH - h * 0.1, w * 0.78, skyH - h * 0.06);
    g.bezierCurveTo(w * 0.9, skyH - h * 0.01, w, skyH + h * 0.02, w, skyH + h * 0.02);
    g.lineTo(w, skyH + h * 0.1).lineTo(0, skyH + h * 0.1).fill();

    // Trees (simple triangles on hills)
    const treePositions = [0.05, 0.12, 0.18, 0.72, 0.78, 0.84, 0.9, 0.95];
    treePositions.forEach((xp) => {
      const tx = w * xp;
      const ty = skyH - h * 0.06;
      const th = h * 0.09 + Math.random() * h * 0.04;
      const tw = th * 0.45;
      g.fill({ color: 0x0d3d1e });
      g.moveTo(tx, ty - th).lineTo(tx - tw / 2, ty).lineTo(tx + tw / 2, ty).fill();
    });

    // Dock planks (left side)
    g.fill({ color: 0x5c3a1e });
    g.rect(0, skyH - 4, w * 0.08, 8).fill();
    g.rect(w * 0.02, skyH - 8, w * 0.04, 4).fill();

    // Cloud puffs
    const drawCloud = (cx: number, cy: number, size: number) => {
      g.fill({ color: 0xd0e8f8, alpha: 0.5 });
      g.circle(cx, cy, size).fill();
      g.circle(cx + size * 0.9, cy + size * 0.2, size * 0.8).fill();
      g.circle(cx - size * 0.8, cy + size * 0.2, size * 0.75).fill();
      g.circle(cx + size * 0.45, cy - size * 0.3, size * 0.65).fill();
    };
    drawCloud(w * 0.15, h * 0.1, h * 0.05);
    drawCloud(w * 0.7, h * 0.08, h * 0.04);
    drawCloud(w * 0.85, h * 0.13, h * 0.035);

    this.bgLayer.addChild(g);
  }

  // ─── Frame ────────────────────────────────────────────────────────────────
  private drawFrame(): void {
    const s = this.cellSize;
    const g = this.cellGap;
    const bw = COLS * (s + g) - g;
    const bh = ROWS * (s + g) - g;
    const pad = Math.floor(s * 0.35);
    const fx = this.boardX - pad;
    const fy = this.boardY - pad;
    const fw = bw + pad * 2;
    const fh = bh + pad * 2;
    const r = 12;

    const frame = new PIXI.Graphics();

    // Outer shadow
    frame.fill({ color: 0x000000, alpha: 0.45 })
      .roundRect(fx + 6, fy + 8, fw, fh, r + 2).fill();

    // Wood grain base
    frame.fill({ color: 0x6b3a1f })
      .roundRect(fx, fy, fw, fh, r).fill();

    // Wood highlights (grain lines)
    frame.setStrokeStyle({ width: 1, color: 0x8b5030, alpha: 0.4 });
    for (let i = 4; i < fh; i += 8) {
      frame.moveTo(fx + r, fy + i).lineTo(fx + fw - r, fy + i).stroke();
    }

    // Inner bevel (dark)
    frame.fill({ color: 0x3d1f08 })
      .roundRect(fx + 6, fy + 6, fw - 12, fh - 12, r - 2).fill();

    // Inner bevel highlight
    frame.fill({ color: 0x8b5030 })
      .roundRect(fx + 8, fy + 8, fw - 16, fh - 16, r - 4).fill();

    // Inner cavity (where grid sits)
    frame.fill({ color: 0x0d1f2e })
      .roundRect(fx + 12, fy + 12, fw - 24, fh - 24, r - 6).fill();

    // Corner bolts
    const boltPositions = [
      [fx + 14, fy + 14], [fx + fw - 14, fy + 14],
      [fx + 14, fy + fh - 14], [fx + fw - 14, fy + fh - 14],
    ];
    boltPositions.forEach(([bx, by]) => {
      frame.fill({ color: 0xc8860a }).circle(bx, by, 5).fill();
      frame.fill({ color: 0xffd700 }).circle(bx - 1, by - 1, 2).fill();
    });

    this.frameLayer.addChild(frame);
  }

  // ─── Raccoon placeholder ──────────────────────────────────────────────────
  private drawRaccoon(): void {
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    // Not enough horizontal space alongside the board — skip
    const boardW = COLS * (this.cellSize + this.cellGap) - this.cellGap;
    if (w - boardW < 160) return;

    const rx = w * 0.82;
    const ry = h * 0.52;
    const scale = Math.min(w, h) / 600;

    const g = new PIXI.Graphics();

    // Body
    g.fill({ color: 0x7a7a7a }).ellipse(rx, ry, 42 * scale, 55 * scale).fill();
    g.fill({ color: 0xc8c8c8 }).ellipse(rx, ry + 10 * scale, 28 * scale, 40 * scale).fill();

    // Head
    g.fill({ color: 0x7a7a7a }).circle(rx, ry - 52 * scale, 28 * scale).fill();
    // Face mask
    g.fill({ color: 0x2a2a2a }).ellipse(rx, ry - 50 * scale, 22 * scale, 16 * scale).fill();
    // Eyes
    g.fill({ color: 0xffffff }).circle(rx - 9 * scale, ry - 54 * scale, 7 * scale).fill();
    g.fill({ color: 0xffffff }).circle(rx + 9 * scale, ry - 54 * scale, 7 * scale).fill();
    g.fill({ color: 0x222222 }).circle(rx - 9 * scale, ry - 54 * scale, 4 * scale).fill();
    g.fill({ color: 0x222222 }).circle(rx + 9 * scale, ry - 54 * scale, 4 * scale).fill();
    g.fill({ color: 0xffffff }).circle(rx - 7 * scale, ry - 56 * scale, 1.5 * scale).fill();
    g.fill({ color: 0xffffff }).circle(rx + 11 * scale, ry - 56 * scale, 1.5 * scale).fill();
    // Nose
    g.fill({ color: 0x333333 }).ellipse(rx, ry - 46 * scale, 4 * scale, 3 * scale).fill();
    // Ears
    g.fill({ color: 0x7a7a7a }).moveTo(rx - 22 * scale, ry - 72 * scale).lineTo(rx - 32 * scale, ry - 90 * scale).lineTo(rx - 10 * scale, ry - 76 * scale).fill();
    g.fill({ color: 0x7a7a7a }).moveTo(rx + 22 * scale, ry - 72 * scale).lineTo(rx + 32 * scale, ry - 90 * scale).lineTo(rx + 10 * scale, ry - 76 * scale).fill();
    // Hat
    g.fill({ color: 0x3d2000 }).rect(rx - 30 * scale, ry - 84 * scale, 60 * scale, 8 * scale).fill();
    g.fill({ color: 0x3d2000 }).rect(rx - 18 * scale, ry - 108 * scale, 36 * scale, 26 * scale).fill();
    g.fill({ color: 0xc8860a }).rect(rx - 20 * scale, ry - 86 * scale, 40 * scale, 4 * scale).fill();

    // Fishing rod (arm extended)
    g.setStrokeStyle({ width: 3 * scale, color: 0x5c3a1e });
    g.moveTo(rx - 20 * scale, ry - 20 * scale)
      .lineTo(rx - 80 * scale, ry - 120 * scale).stroke();

    // Fishing line
    g.setStrokeStyle({ width: 1, color: 0xcccccc, alpha: 0.8 });
    g.moveTo(rx - 80 * scale, ry - 120 * scale)
      .lineTo(this.boardX + COLS * (this.cellSize + this.cellGap) * 0.5, this.boardY + ROWS * (this.cellSize + this.cellGap) - 20).stroke();

    // Hook
    const hx = this.boardX + COLS * (this.cellSize + this.cellGap) * 0.5;
    const hy = this.boardY + ROWS * (this.cellSize + this.cellGap) - 20;
    g.fill({ color: 0xaaaaaa }).circle(hx, hy, 4).fill();

    // Legs
    g.fill({ color: 0x7a7a7a }).rect(rx - 18 * scale, ry + 45 * scale, 14 * scale, 24 * scale).fill();
    g.fill({ color: 0x7a7a7a }).rect(rx + 4 * scale, ry + 45 * scale, 14 * scale, 24 * scale).fill();
    g.fill({ color: 0x3d2000 }).ellipse(rx - 11 * scale, ry + 70 * scale, 10 * scale, 5 * scale).fill();
    g.fill({ color: 0x3d2000 }).ellipse(rx + 11 * scale, ry + 70 * scale, 10 * scale, 5 * scale).fill();

    this.uiLayer.addChild(g);
  }

  // ─── Logo ─────────────────────────────────────────────────────────────────
  private drawLogo(): void {
    const w = this.app.screen.width;

    // Frame top edge (where wood starts)
    const framePad = Math.floor(this.cellSize * 0.35);
    const frameTop = this.boardY - framePad;

    const logoFontSize = Math.min(w * 0.04, 36);
    const subFontSize  = Math.min(w * 0.018, 12);
    const totalTextH   = logoFontSize + subFontSize + 4;

    // Only draw if there's enough room above the frame
    const availableH = frameTop - 6;
    if (availableH < totalTextH * 0.4) return; // not enough space — skip

    this.logoText = new PIXI.Text({
      text: 'LE FISHERMAN',
      style: {
        fontFamily: 'Georgia, serif',
        fontSize: logoFontSize,
        fontWeight: 'bold',
        fill: 0xffd700,
        dropShadow: {
          color: 0x000000,
          blur: 6,
          distance: 3,
          angle: Math.PI / 4,
          alpha: 0.8,
        },
        letterSpacing: 4,
      },
    });
    this.logoText.anchor.set(0.5, 1); // anchor bottom so it sits just above sub
    this.logoText.x = w / 2;

    const sub = new PIXI.Text({
      text: 'HACKSAW GAMING',
      style: {
        fontFamily: 'Arial, sans-serif',
        fontSize: subFontSize,
        fontWeight: '600',
        fill: 0x80a0c0,
        letterSpacing: 3,
      },
    });
    sub.anchor.set(0.5, 1); // anchor bottom
    sub.x = w / 2;

    // Position both above the frame top with a small gap
    sub.y        = frameTop - 6;
    this.logoText.y = sub.y - sub.height - 2;

    this.uiLayer.addChild(this.logoText, sub);
  }

  // ─── Grid ─────────────────────────────────────────────────────────────────
  private createGrid(): void {
    this.cells = [];
    for (let col = 0; col < COLS; col++) {
      this.cells[col] = [];
      for (let row = 0; row < ROWS; row++) {
        const cell = this.createCell(col, row);
        this.cells[col][row] = cell;
        this.boardLayer.addChild(cell.container);
      }
    }
  }

  private createCell(col: number, row: number): Cell {
    const s = this.cellSize;
    const g = this.cellGap;
    const baseX = this.boardX + col * (s + g) + s / 2;
    const baseY = this.boardY + row * (s + g) + s / 2;

    const container = new PIXI.Container();
    container.x = baseX;
    container.y = baseY;

    // Glow ring (hidden by default)
    const glowRing = new PIXI.Graphics();
    glowRing.alpha = 0;
    container.addChild(glowRing);

    // Background rect (used as fallback when no sprite)
    const bg = new PIXI.Graphics();
    container.addChild(bg);

    // Sprite (used when texture is loaded)
    const sprite = new PIXI.Sprite();
    sprite.anchor.set(0.5);
    sprite.visible = false;
    container.addChild(sprite);

    // Symbol label
    const label = new PIXI.Text({
      text: '',
      style: {
        fontFamily: 'Arial Black, Arial, sans-serif',
        fontSize: Math.floor(s * 0.28),
        fontWeight: '900',
        fill: 0xffffff,
      },
    });
    label.anchor.set(0.5, 0.55);
    label.y = s * 0.06;
    container.addChild(label);

    // Sub label (tier name)
    const subLabel = new PIXI.Text({
      text: '',
      style: {
        fontFamily: 'Arial, sans-serif',
        fontSize: Math.floor(s * 0.15),
        fontWeight: '600',
        fill: 0xaaaaaa,
      },
    });
    subLabel.anchor.set(0.5, 0);
    subLabel.y = s * 0.26;
    container.addChild(subLabel);

    const cell: Cell = {
      container, bg, glowRing, sprite, label, subLabel,
      symbol: null, col, row, baseX, baseY,
    };

    return cell;
  }

  private drawCell(cell: Cell, symbol: SymbolType | null): void {
    const s = this.cellSize;
    const cfg = symbol ? SYMBOL_CONFIG[symbol] : null;
    const border = cfg ? cfg.borderColor : 0x1a3a5c;
    const r = Math.floor(s * 0.1);

    cell.symbol = symbol;

    const tex = symbol ? this.textures[symbol] : undefined;

    if (tex) {
      // ── Sprite mode ──────────────────────────────────────────────────────
      cell.bg.clear();
      // Thin glow border behind sprite
      cell.bg.fill({ color: 0x000000, alpha: 0.35 })
        .roundRect(-s / 2 + 2, -s / 2 + 2, s, s, r).fill();
      cell.bg.setStrokeStyle({ width: 2, color: border, alpha: 0.7 })
        .roundRect(-s / 2, -s / 2, s, s, r).stroke();

      cell.sprite.texture = tex;
      cell.sprite.width  = s - 4;
      cell.sprite.height = s - 4;
      cell.sprite.visible = true;

      cell.label.text = '';
      cell.subLabel.text = '';
    } else {
      // ── Fallback graphics mode ────────────────────────────────────────────
      const color = cfg ? cfg.color : 0x0d1f2e;
      cell.sprite.visible = false;

      cell.bg.clear();
      cell.bg.fill({ color: 0x000000, alpha: 0.3 })
        .roundRect(-s / 2 + 2, -s / 2 + 2, s, s, r).fill();
      cell.bg.fill({ color })
        .roundRect(-s / 2, -s / 2, s, s, r).fill();
      cell.bg.setStrokeStyle({ width: 2, color: border })
        .roundRect(-s / 2, -s / 2, s, s, r).stroke();
      cell.bg.fill({ color: 0xffffff, alpha: 0.06 })
        .roundRect(-s / 2 + 2, -s / 2 + 2, s - 4, (s - 4) * 0.45, r - 1).fill();

      if (cfg) {
        cell.label.text = cfg.label;
        cell.label.style.fill = cfg.textColor;
        cell.label.style.fontSize = this.getLabelSize(cfg.label);
        cell.subLabel.text = symbol === 'CLAM' ? '✦ WILD ✦' : symbol === 'SCATTER' ? '✦ FREE ✦' : '';
        cell.subLabel.style.fill = cfg.borderColor;
      } else {
        cell.label.text = '';
        cell.subLabel.text = '';
      }
    }

    // Glow ring (same in both modes)
    cell.glowRing.clear();
    if (cfg) {
      cell.glowRing.setStrokeStyle({ width: 3, color: cfg.borderColor, alpha: 0.8 })
        .roundRect(-s / 2 - 3, -s / 2 - 3, s + 6, s + 6, r + 3).stroke();
    }
  }

  private getLabelSize(label: string): number {
    const s = this.cellSize;
    if (label.length <= 1) return Math.floor(s * 0.38);
    if (label.length <= 4) return Math.floor(s * 0.28);
    return Math.floor(s * 0.2);
  }

  private repositionGrid(): void {
    for (let col = 0; col < COLS; col++) {
      for (let row = 0; row < ROWS; row++) {
        const cell = this.cells[col]?.[row];
        if (!cell) continue;
        const s = this.cellSize;
        const g = this.cellGap;
        cell.baseX = this.boardX + col * (s + g) + s / 2;
        cell.baseY = this.boardY + row * (s + g) + s / 2;
        cell.container.x = cell.baseX;
        cell.container.y = cell.baseY;
        this.drawCell(cell, cell.symbol);
      }
    }
  }

  // ─── Win overlay ──────────────────────────────────────────────────────────
  private createWinOverlay(): void {
    this.winContainer = new PIXI.Container();
    this.winContainer.alpha = 0;

    this.winBg = new PIXI.Graphics();
    this.winContainer.addChild(this.winBg);

    this.winText = new PIXI.Text({
      text: '',
      style: {
        fontFamily: 'Georgia, serif',
        fontSize: 42,
        fontWeight: 'bold',
        fill: 0xffd700,
        dropShadow: {
          color: 0x000000,
          blur: 8,
          distance: 3,
          angle: Math.PI / 3,
          alpha: 0.9,
        },
        stroke: { color: 0x8b4500, width: 3 },
      },
    });
    this.winText.anchor.set(0.5);
    this.winContainer.addChild(this.winText);

    this.fxLayer.addChild(this.winContainer);
  }

  // ─── Public API ───────────────────────────────────────────────────────────

  setBoard(board: Board): void {
    for (let col = 0; col < COLS; col++) {
      for (let row = 0; row < ROWS; row++) {
        const cell = this.cells[col][row];
        this.drawCell(cell, board[col][row]);
        cell.container.x = cell.baseX;
        cell.container.y = cell.baseY;
        cell.container.alpha = 1;
        cell.container.scale.set(1);
      }
    }
  }

  async animateSpin(board: Board, turbo: boolean): Promise<void> {
    const speed = turbo ? 0.4 : 1;

    // Phase 1: current symbols fall DOWN and fade out (mirror of entry)
    const exitPromises: Promise<void>[] = [];
    for (let col = 0; col < COLS; col++) {
      for (let row = 0; row < ROWS; row++) {
        const cell = this.cells[col][row];
        // Stagger: top rows exit first so they cascade downward naturally
        const delay = (col * 25 + row * 20) * speed;
        exitPromises.push(
          this.delay(delay).then(() =>
            Promise.all([
              this.tween(cell.container as unknown as Record<string, number>, 'y', cell.baseY + this.cellSize * 2, 220 * speed, easeInQuad),
              this.tween(cell.container as unknown as Record<string, number>, 'alpha', 0, 180 * speed, easeInQuad),
            ])
          ).then(() => {})
        );
      }
    }
    await Promise.all(exitPromises);

    // Update symbols
    for (let col = 0; col < COLS; col++) {
      for (let row = 0; row < ROWS; row++) {
        this.drawCell(this.cells[col][row], board[col][row]);
      }
    }

    // Phase 2: new symbols fall in from above, staggered by column
    const entryPromises: Promise<void>[] = [];
    for (let col = 0; col < COLS; col++) {
      for (let row = 0; row < ROWS; row++) {
        const cell = this.cells[col][row];
        const startY = cell.baseY - (ROWS - row + 1) * (this.cellSize + this.cellGap) * 1.2;
        cell.container.y = startY;
        cell.container.alpha = 0;
        cell.container.scale.set(1);

        const colDelay = col * 60 * speed;
        const rowDelay = row * 25 * speed;

        entryPromises.push(
          this.delay(colDelay + rowDelay).then(() =>
            Promise.all([
              this.tween(cell.container as unknown as Record<string, number>, 'y', cell.baseY, 380 * speed, easeOutBounce),
              this.tween(cell.container as unknown as Record<string, number>, 'alpha', 1, 120 * speed, linear),
            ])
          ).then(() => {})
        );
      }
    }
    await Promise.all(entryPromises);

    this.onSpinAnimationDone?.();
  }

  async animateWinClusters(clusters: Cluster[], winAmount: number, turbo: boolean): Promise<void> {
    const speed = turbo ? 0.35 : 1;

    // Collect winning positions
    const winSet = new Set<string>();
    for (const cluster of clusters) {
      for (const pos of cluster.positions) {
        winSet.add(`${pos.col},${pos.row}`);
      }
    }

    // Dim non-winning cells
    const dimPromises: Promise<void>[] = [];
    for (let col = 0; col < COLS; col++) {
      for (let row = 0; row < ROWS; row++) {
        if (!winSet.has(`${col},${row}`)) {
          dimPromises.push(
            this.tween(this.cells[col][row].container as unknown as Record<string, number>, 'alpha', 0.3, 200 * speed, easeOutQuad)
          );
        }
      }
    }
    await Promise.all(dimPromises);

    // Pulse winning cells + show glow ring
    for (const cluster of clusters) {
      for (const pos of cluster.positions) {
        const cell = this.cells[pos.col][pos.row];
        this.tweenGlow(cell, true);
      }
    }

    // Pulse scale x2
    for (let pulse = 0; pulse < 2; pulse++) {
      const up: Promise<void>[] = [];
      const down: Promise<void>[] = [];
      for (const cluster of clusters) {
        for (const pos of cluster.positions) {
          const c = this.cells[pos.col][pos.row];
          up.push(this.tweenScale(c.container, 1.12, 200 * speed));
        }
      }
      await Promise.all(up);
      for (const cluster of clusters) {
        for (const pos of cluster.positions) {
          const c = this.cells[pos.col][pos.row];
          down.push(this.tweenScale(c.container, 1.0, 180 * speed));
        }
      }
      await Promise.all(down);
    }

    // Show win amount
    await this.showWinText(winAmount, speed);

    // Brief pause to admire
    await this.delay(600 * speed);

    // Hide win text
    this.hideWinText();

    // Restore non-winning cells
    const restorePromises: Promise<void>[] = [];
    for (let col = 0; col < COLS; col++) {
      for (let row = 0; row < ROWS; row++) {
        if (!winSet.has(`${col},${row}`)) {
          restorePromises.push(
            this.tween(this.cells[col][row].container as unknown as Record<string, number>, 'alpha', 1, 150 * speed, easeOutQuad)
          );
        }
      }
    }
    await Promise.all(restorePromises);

    this.onWinAnimationDone?.();
  }

  async animateExplode(positions: Position[], turbo: boolean): Promise<void> {
    const speed = turbo ? 0.35 : 1;

    const explodePromises: Promise<void>[] = [];
    for (const pos of positions) {
      const cell = this.cells[pos.col][pos.row];
      this.tweenGlow(cell, false);
      this.spawnParticles(cell.baseX, cell.baseY, cell.symbol);

      explodePromises.push(
        Promise.all([
          this.tweenScale(cell.container, 1.4, 180 * speed),
          this.tween(cell.container as unknown as Record<string, number>, 'alpha', 0, 200 * speed, easeOutQuad),
        ]).then(() => {
          cell.container.scale.set(1);
          cell.container.alpha = 0;
          cell.symbol = null;
        })
      );
    }
    await Promise.all(explodePromises);
  }

  async animateCascade(
    board: Board,
    removedPositions: Position[],
    newSymbolsPerCol: (string | null)[][],
    turbo: boolean
  ): Promise<void> {
    const speed = turbo ? 0.35 : 1;
    const s = this.cellSize;
    const g = this.cellGap;
    const removedSet = new Set<string>(removedPositions.map(p => `${p.col},${p.row}`));

    const allPromises: Promise<void>[] = [];

    for (let col = 0; col < COLS; col++) {
      const fresh = (newSymbolsPerCol[col] ?? []).filter(Boolean) as SymbolType[];
      if (fresh.length === 0) continue;

      // Separate removed cells from survivor cells (preserving top→bottom order)
      const survivorCells: Cell[] = [];
      const removedCells: Cell[] = [];
      for (let row = 0; row < ROWS; row++) {
        const cell = this.cells[col][row];
        if (removedSet.has(`${col},${row}`)) {
          removedCells.push(cell);
        } else {
          survivorCells.push(cell);
        }
      }

      // Survivors slide DOWN to bottom rows [fresh.length … ROWS-1]
      survivorCells.forEach((cell, i) => {
        const newRow = fresh.length + i;
        const targetY = this.boardY + newRow * (s + g) + s / 2;
        this.cells[col][newRow] = cell;
        cell.row = newRow;
        cell.baseY = targetY;
        cell.container.alpha = 1;
        if (Math.abs(cell.container.y - targetY) > 1) {
          allPromises.push(
            this.tween(cell.container as unknown as Record<string, number>, 'y', targetY, 280 * speed, easeOutQuad)
          );
        } else {
          cell.container.y = targetY;
        }
      });

      // Fresh symbols: reuse removed cell objects, drop from above into top rows [0 … fresh.length-1]
      removedCells.forEach((cell, i) => {
        if (i >= fresh.length) return;
        const newRow = i;
        const targetY = this.boardY + newRow * (s + g) + s / 2;
        this.drawCell(cell, board[col][newRow]);
        this.cells[col][newRow] = cell;
        cell.row = newRow;
        cell.baseY = targetY;
        cell.container.y = this.boardY - (fresh.length - i + 1) * (s + g);
        cell.container.alpha = 0;
        cell.container.scale.set(1);

        const dropDelay = i * 45 * speed;
        allPromises.push(
          this.delay(dropDelay).then(() =>
            Promise.all([
              this.tween(cell.container as unknown as Record<string, number>, 'y', targetY, 340 * speed, easeOutBounce),
              this.tween(cell.container as unknown as Record<string, number>, 'alpha', 1, 150 * speed, linear),
            ])
          ).then(() => {})
        );
      });
    }

    if (allPromises.length > 0) await Promise.all(allPromises);

    // Safety snap: ensure everything is pixel-perfect
    this.snapAllToBoard(board);
    this.onCascadeDone?.();
  }

  snapAllToBoard(board: Board): void {
    const s = this.cellSize;
    const g = this.cellGap;
    for (let col = 0; col < COLS; col++) {
      for (let row = 0; row < ROWS; row++) {
        const cell = this.cells[col][row];
        cell.container.x = cell.baseX;
        cell.container.y = this.boardY + row * (s + g) + s / 2;
        cell.baseY = cell.container.y;
        cell.row = row;
        cell.container.alpha = 1;
        cell.container.scale.set(1);
        if (cell.symbol !== board[col][row]) {
          this.drawCell(cell, board[col][row]);
        }
      }
    }
  }

  // ─── Win text ─────────────────────────────────────────────────────────────
  private async showWinText(amount: number, speed: number): Promise<void> {
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    const cx = this.boardX + (COLS * (this.cellSize + this.cellGap) - this.cellGap) / 2;
    const cy = this.boardY + (ROWS * (this.cellSize + this.cellGap) - this.cellGap) / 2;

    this.winText.text = `+$${amount.toFixed(2)}`;
    this.winText.style.fontSize = Math.min(w * 0.06, 52);
    this.winText.x = cx;
    this.winText.y = cy;

    this.winBg.clear();
    const tw = this.winText.width + 60;
    const th = this.winText.height + 24;
    this.winBg.fill({ color: 0x000000, alpha: 0.7 })
      .roundRect(cx - tw / 2, cy - th / 2, tw, th, 12).fill();
    this.winBg.setStrokeStyle({ width: 2, color: 0xffd700, alpha: 0.9 })
      .roundRect(cx - tw / 2, cy - th / 2, tw, th, 12).stroke();

    this.winContainer.alpha = 0;
    this.winContainer.scale.set(0.5);

    await Promise.all([
      this.tween(this.winContainer as unknown as Record<string, number>, 'alpha', 1, 250 * speed, easeOutBack),
      this.tweenScale(this.winContainer, 1, 300 * speed),
    ]);
  }

  private hideWinText(): void {
    this.tween(this.winContainer as unknown as Record<string, number>, 'alpha', 0, 200, easeOutQuad);
  }

  // ─── Particles ────────────────────────────────────────────────────────────
  private spawnParticles(x: number, y: number, symbol: SymbolType | null): void {
    if (!symbol) return;
    const cfg = SYMBOL_CONFIG[symbol];
    const count = 8;

    for (let i = 0; i < count; i++) {
      const p = new PIXI.Graphics();
      p.fill({ color: cfg.borderColor }).circle(0, 0, 3 + Math.random() * 3).fill();
      p.x = x;
      p.y = y;
      this.fxLayer.addChild(p);

      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const speed = 80 + Math.random() * 120;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed - 60;
      let elapsed = 0;
      const duration = 500 + Math.random() * 300;

      let particleDone = false;
      const pfn = (t: PIXI.Ticker) => {
        if (particleDone) return;
        elapsed += t.deltaMS;
        const progress = elapsed / duration;
        if (progress >= 1) {
          particleDone = true;
          this.fxLayer.removeChild(p);
          this.app.ticker.remove(pfn);
          return;
        }
        p.x = x + vx * (elapsed / 1000);
        p.y = y + vy * (elapsed / 1000) + 0.5 * 400 * (elapsed / 1000) ** 2;
        p.alpha = 1 - easeInQuad(progress);
        p.scale.set(1 - progress * 0.5);
      };
      this.app.ticker.add(pfn);
    }
  }

  // ─── Tween glow ───────────────────────────────────────────────────────────
  private tweenGlow(cell: Cell, show: boolean): void {
    this.tween(cell.glowRing as unknown as Record<string, number>, 'alpha', show ? 0.9 : 0, show ? 200 : 150, easeOutQuad);
  }

  // ─── Tween engine ─────────────────────────────────────────────────────────
  private tween(
    target: Record<string, number>,
    prop: string,
    to: number,
    duration: number,
    ease: (t: number) => number = easeOutQuad
  ): Promise<void> {
    return new Promise<void>((resolve) => {
      const from = target[prop];
      if (duration <= 0 || Math.abs(from - to) < 0.001) {
        target[prop] = to;
        resolve();
        return;
      }
      this.tweens.push({ target, prop, from, to, elapsed: 0, duration, ease, onComplete: resolve });
    });
  }

  private tweenScale(obj: PIXI.Container | PIXI.Graphics, to: number, duration: number): Promise<void> {
    return new Promise<void>((resolve) => {
      const from = obj.scale.x;
      if (duration <= 0) { obj.scale.set(to); resolve(); return; }
      let elapsed = 0;
      let done = false;
      // PIXI v8: ticker.add() returns the Ticker itself, NOT a listener.
      // Use ticker.remove(fn) to unsubscribe — never call tick.destroy().
      const fn = (t: PIXI.Ticker) => {
        if (done) return;
        elapsed += t.deltaMS;
        const progress = Math.min(elapsed / duration, 1);
        obj.scale.set(from + (to - from) * easeOutBack(progress));
        if (progress >= 1) {
          done = true;
          obj.scale.set(to);
          this.app.ticker.remove(fn);
          resolve();
        }
      };
      this.app.ticker.add(fn);
    });
  }

  private delay(ms: number): Promise<void> {
    if (ms <= 0) return Promise.resolve();
    return new Promise((resolve) => {
      let elapsed = 0;
      let done = false;
      const fn = (t: PIXI.Ticker) => {
        if (done) return;
        elapsed += t.deltaMS;
        if (elapsed >= ms) {
          done = true;
          this.app.ticker.remove(fn);
          resolve();
        }
      };
      this.app.ticker.add(fn);
    });
  }

  // ─── Ticker ───────────────────────────────────────────────────────────────
  private tick(deltaMS: number): void {
    const done: TweenTask[] = [];
    for (const tw of this.tweens) {
      tw.elapsed += deltaMS;
      const progress = Math.min(tw.elapsed / tw.duration, 1);
      tw.target[tw.prop] = tw.from + (tw.to - tw.from) * tw.ease(progress);
      if (progress >= 1) {
        tw.target[tw.prop] = tw.to;
        done.push(tw);
        tw.onComplete?.();
      }
    }
    this.tweens = this.tweens.filter((tw) => !done.includes(tw));
  }

  // ─── Loading screen ───────────────────────────────────────────────────────
  showLoadingProgress(progress: number): void {
    // Handled by HTML overlay
  }

  destroy(): void {
    window.removeEventListener('resize', () => this.onResize());
    this.app.destroy(true);
  }
}
