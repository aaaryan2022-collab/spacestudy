import * as Phaser from 'phaser';
import {
  WORLD,
  CAMERA,
  WALLS,
  FURNITURE_BODIES,
  INTERACTION_ZONES,
  PROPS,
  NPCS,
  PLAYER,
  propFootY,
  getPlayerName,
  getPlayerTexture,
  getPlayerSuitColor,
  type SuitColorId,
} from './layout';
import { focusTimer } from './timer-store';
import { nearDesk, playerPos, roomNotice } from './signals';

type Depthable = Phaser.GameObjects.Image | Phaser.Physics.Arcade.Sprite | Phaser.GameObjects.Container;

interface FurnitureBody {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface InteractionZone {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}

interface AstronautParts {
  container: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Image;
  helmet: Phaser.GameObjects.Image;
  visor: Phaser.GameObjects.Graphics;
  backpack: Phaser.GameObjects.Image;
  face: Phaser.GameObjects.Image | null; // user avatar composited
  nameTag: Phaser.GameObjects.Text;
  shadow: Phaser.GameObjects.Graphics;
}

/**
 * The study-room scene: camera follow, smooth movement with acceleration,
 * wall sliding, chibi astronaut with animated parts, ambient prop animations,
 * depth sorting with blob shadows, interaction zones.
 */
export class RoomScene extends Phaser.Scene {
  private player!: AstronautParts;
  private npcs: Phaser.Physics.Arcade.Sprite[] = [];
  private npcShadows: { npc: Phaser.Physics.Arcade.Sprite; shadow: Phaser.GameObjects.Graphics }[] = [];
  private nameTags: { tag: Phaser.GameObjects.Text; target: Phaser.GameObjects.Sprite }[] = [];
  private furniture: { obj: Depthable; footY: number; body?: Phaser.Physics.Arcade.StaticBody }[] = [];
  private ambientProps: { obj: Phaser.GameObjects.Image; anim: string; baseY: number; baseScale: number; phase: number }[] = [];

  private upKeys: Phaser.Input.Keyboard.Key[] = [];
  private downKeys: Phaser.Input.Keyboard.Key[] = [];
  private leftKeys: Phaser.Input.Keyboard.Key[] = [];
  private rightKeys: Phaser.Input.Keyboard.Key[] = [];

  private velocity = { x: 0, y: 0 };
  private isMoving = false;
  private walkCycle = 0;
  private idleCycle = 0;
  private lastInteractionZone: InteractionZone | null = null;
  private interactionPrompt: Phaser.GameObjects.Container | null = null;
  private prefersReducedMotion = false;
  private playerSprite!: Phaser.Physics.Arcade.Sprite;

  constructor() {
    super('room');
  }

  preload() {
    // Load all assets - organized by category (SVG files)
    const load = (key: string) => this.load.image(key, `/game/${key}.svg`);

    // Background
    load('room_bg');
    load('window_bg');
    load('wall_panel_left');
    load('wall_panel_right');
    load('floor_glow_1');
    load('floor_glow_2');

    // Furniture & props
    load('sofa');
    load('globe');
    load('globe_dais');
    load('desk');
    load('chair');
    load('monitor_left');
    load('monitor_right');
    load('plant_large');
    load('plant_small');
    load('rocket');
    load('trophy');
    load('bookshelf');
    load('console');
    load('screen');

    // Characters
    for (const suit of ['blue', 'purple', 'green', 'orange', 'pink', 'cyan'] as const) {
      load(`astronaut_${suit}`);
    }
    for (const n of NPCS) load(n.texture);

    // Audio (optional - can add later)
  }

  create() {
    // Physics world bounds
    this.physics.world.setBounds(0, 0, WORLD.width, WORLD.height);

    // Check reduced motion preference
    this.prefersReducedMotion = this.game.device.os.desktop &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ========== BACKGROUND LAYER ==========
    this.add.image(0, 0, 'room_bg').setOrigin(0, 0).setDepth(0);

    // Window with planet (parallax-ready)
    const windowBg = this.add.image(800, 60, 'window_bg').setDepth(1).setScale(1.0);
    this.addAmbientAnim(windowBg, 'twinkle', 60);

    // Wall panels with glow
    const wallLeft = this.add.image(40, 450, 'wall_panel_left').setDepth(2);
    const wallRight = this.add.image(1560, 450, 'wall_panel_right').setDepth(2).setFlipX(true);
    this.addAmbientAnim(wallLeft, 'pulse', 450);
    this.addAmbientAnim(wallRight, 'pulse', 450);

    // Floor glows
    const floorGlow1 = this.add.image(400, 700, 'floor_glow_1').setDepth(3).setScale(1.2).setAlpha(0.6);
    const floorGlow2 = this.add.image(1200, 700, 'floor_glow_2').setDepth(3).setScale(1.2).setAlpha(0.6);
    this.addAmbientAnim(floorGlow1, 'pulse', 700);
    this.addAmbientAnim(floorGlow2, 'pulse', 700);

    // ========== COLLISION BODIES ==========
    const solids: Phaser.Physics.Arcade.StaticBody[] = [];

    // Walls
    for (const w of WALLS) {
      const body = this.physics.add.staticBody(w.x + w.w / 2, w.y + w.h / 2, w.w, w.h);
      solids.push(body);
    }

    // Furniture collision bodies
    for (const f of FURNITURE_BODIES) {
      const body = this.physics.add.staticBody(f.x, f.y, f.w, f.h);
      solids.push(body);
    }

    // ========== FURNITURE SPRITES ==========
    for (const p of PROPS) {
      const img = this.add.image(p.x, p.y, p.key);
      if (p.flipX) img.setFlipX(true);
      if (p.scale) img.setScale(p.scale);
      img.setDepth(10 + propFootY(p) / 10 + (p.depthOffset ?? 0));

      this.furniture.push({
        obj: img,
        footY: propFootY(p),
      });

      // Add ambient animation if specified
      if (p.anim && p.anim !== 'none') {
        this.addAmbientAnim(img, p.anim, p.y);
      }
    }

    // ========== NPCs ==========
    for (const n of NPCS) {
      const npc = this.physics.add.sprite(n.x, n.y, n.texture);
      const body = npc.body as Phaser.Physics.Arcade.Body;
      body.immovable = true;
      body.allowGravity = false;
      body.setSize(npc.width * 0.6, npc.height * 0.6).setOffset(npc.width * 0.2, npc.height * 0.4);
      this.npcs.push(npc);

      // Soft contact shadow so the NPC reads as grounded, not floating
      const shadow = this.add.graphics();
      shadow.fillStyle(0x000000, 0.22);
      shadow.fillEllipse(0, 0, npc.width * 0.7, npc.height * 0.18);
      shadow.setPosition(npc.x, npc.y + npc.height * 0.4);
      shadow.setDepth(npc.depth - 1);
      this.npcShadows.push({ npc, shadow });

      this.nameTags.push({
        tag: this.addNameTag(n.name, npc),
        target: npc,
      });
    }

    // ========== PLAYER ASTRONAUT ==========
    this.player = this.createAstronaut(PLAYER.startX, PLAYER.startY, getPlayerTexture());
    // Create a physics sprite for collision, then sync container to it
    const playerSprite = this.physics.add.sprite(PLAYER.startX, PLAYER.startY, getPlayerTexture());
    playerSprite.setVisible(false); // we use container for visuals
    const pbody = playerSprite.body as Phaser.Physics.Arcade.Body;
    pbody.allowGravity = false;
    pbody.collideWorldBounds = true;
    pbody.setSize(PLAYER.bodyWidth, PLAYER.bodyHeight);
    pbody.setOffset(-PLAYER.bodyWidth / 2, -PLAYER.bodyHeight / 2 + PLAYER.bodyOffsetY);
    pbody.setMaxVelocity(PLAYER.speed, PLAYER.speed);

    // Sync container to physics sprite each frame
    this.player.container.setPosition(PLAYER.startX, PLAYER.startY);
    this.playerSprite = playerSprite;

    // Add player to furniture list for depth sorting
    this.furniture.push({
      obj: this.player.container,
      footY: this.player.container.y + this.player.container.height / 2,
    });

    this.player.nameTag = this.addNameTag(getPlayerName(), this.player.container as any, true);

    // Collisions
    for (const body of solids) {
      this.physics.add.collider(playerSprite, body);
    }
    for (const npc of this.npcs) {
      this.physics.add.collider(playerSprite, npc);
    }

    // ========== CAMERA ==========
    this.cameras.main.setBounds(0, 0, WORLD.width, WORLD.height);
    this.cameras.main.startFollow(this.player.container, true, CAMERA.lerp, CAMERA.lerp);
    this.cameras.main.setRoundPixels(true); // prevents sub-pixel shimmer

    // ========== INPUT ==========
    this.setupInput();

    // ========== INTERACTION PROMPT ==========
    this.createInteractionPrompt();

    // ========== DEPTH SORTING ==========
    this.events.on('update', () => this.updateDepth());

    // ========== CLEANUP ==========
    this.events.once('shutdown', () => this.cleanup());
  }

  private createAstronaut(x: number, y: number, texture: string): AstronautParts {
    const container = this.add.container(x, y);
    container.setDepth(9000);

    // Shadow (blob under feet)
    const shadow = this.add.graphics();
    shadow.fillStyle(0x000000, 0.25);
    shadow.fillEllipse(0, 18, 36, 10);
    shadow.setDepth(5);

    // Body (suit)
    const body = this.add.image(0, 0, texture).setOrigin(0.5, 0.5);

    // Backpack (oxygen tank)
    const backpack = this.add.image(14, -2, texture).setOrigin(0.5, 0.5).setScale(0.4).setVisible(false);
    // We'll draw backpack as part of body sprite sheet or separate - for now use body

    // Helmet glass
    const helmet = this.add.image(0, -8, texture).setOrigin(0.5, 0.5).setScale(0.8).setVisible(false);

    // Visor highlight (drawn with graphics)
    const visor = this.add.graphics();
    visor.setDepth(1);

    // Face (avatar) - will be set later
    let face: Phaser.GameObjects.Image | null = null;

    container.add([shadow, body, helmet, visor]);

    // Name tag
    const nameTag = this.add
      .text(0, -50, '', {
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: '14px',
        color: '#7fe7ff',
        stroke: '#0a0e1f',
        strokeThickness: 3,
        align: 'center',
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 1)
      .setDepth(9001);

    return { container, body, helmet, visor, backpack, face, nameTag, shadow };
  }

  private setupInput() {
    const kb = this.input.keyboard;
    if (!kb) return;
    const K = Phaser.Input.Keyboard.KeyCodes;
    const make = (code: number) => kb.addKey(code);

    this.upKeys = [make(K.W), make(K.UP)];
    this.downKeys = [make(K.S), make(K.DOWN)];
    this.leftKeys = [make(K.A), make(K.LEFT)];
    this.rightKeys = [make(K.D), make(K.RIGHT)];

    const e = make(K.E);
    const capture: number[] = [K.W, K.A, K.S, K.D, K.UP, K.DOWN, K.LEFT, K.RIGHT, K.E];
    for (const c of capture) kb.addCapture(c);

    this.events.on(Phaser.Input.Keyboard.Events.KEY_DOWN, (key: Phaser.Input.Keyboard.Key) => {
      if (key === e && this.lastInteractionZone) {
        this.handleInteraction(this.lastInteractionZone);
      }
    });
  }

  private createInteractionPrompt() {
    const container = this.add.container(0, 0);
    container.setDepth(10000);
    container.setVisible(false);

    const bg = this.add.graphics();
    bg.fillStyle(0x101529, 0.95);
    bg.lineStyle(2, 0x35e0ff, 0.8);
    bg.fillRoundedRect(-80, -20, 160, 40, 10);
    bg.strokeRoundedRect(-80, -20, 160, 40, 10);

    const text = this.add.text(0, 0, '', {
      fontFamily: 'Inter, system-ui, sans-serif',
      fontSize: '13px',
      color: '#35e0ff',
      fontStyle: 'bold',
    }).setOrigin(0.5);

    const keyHint = this.add.text(0, 0, '[E]', {
      fontFamily: 'JetBrains Mono, monospace',
      fontSize: '11px',
      color: '#8b9bb8',
    }).setOrigin(0.5).setPosition(0, 18);

    container.add([bg, text, keyHint]);
    this.interactionPrompt = container;
  }

  private showInteractionPrompt(zone: InteractionZone) {
    if (!this.interactionPrompt) return;
    const player = this.player.container;
    this.interactionPrompt.setPosition(player.x, player.y - player.height / 2 - 60);
    (this.interactionPrompt.getAt(1) as Phaser.GameObjects.Text).setText(`Press E to ${zone.label}`);
    this.interactionPrompt.setVisible(true);
  }

  private hideInteractionPrompt() {
    if (this.interactionPrompt) this.interactionPrompt.setVisible(false);
  }

  private handleInteraction(zone: InteractionZone) {
    const status = focusTimer.read().status;

    if (zone.label === 'Focus Timer') {
      if (status === 'idle') {
        focusTimer.start();
      } else if (status === 'paused') {
        focusTimer.resume();
      }
      // Sit down animation
      this.setPlayerSeated(true);
    } else if (zone.label === 'Rest') {
      // Placeholder - sofa interaction
      this.showToast('Sofa: Rest feature coming soon');
    } else if (zone.label === 'View Galaxy') {
      // Placeholder - globe interaction
      this.showToast('Globe: Galaxy view coming soon');
    }
  }

  private showToast(message: string) {
    roomNotice.show(message);
  }

  private setPlayerSeated(seated: boolean) {
    // Visual: change pose, lock movement handled in update()
    this.player.body.setTint(seated ? 0xffffff : 0xffffff); // placeholder
    // In a full implementation, swap to seated sprite frame
  }

  private handleWallCollision(_player: Phaser.GameObjects.GameObject, _body: Phaser.Physics.Arcade.StaticBody) {
    // Phaser's arcade physics handles sliding automatically when body is not immovable
    // and we're using velocity-based movement with drag
  }

  private held(keys: Phaser.Input.Keyboard.Key[]): boolean {
    return keys.some((k) => k.isDown);
  }

  override update(time: number, delta: number) {
    const dt = delta / 1000; // seconds
    const status = focusTimer.read().status;
    const locked = status === 'running';

    // ========== MOVEMENT PHYSICS ==========
    if (!locked) {
      let inputX = 0;
      let inputY = 0;
      if (this.held(this.leftKeys)) inputX -= 1;
      if (this.held(this.rightKeys)) inputX += 1;
      if (this.held(this.upKeys)) inputY -= 1;
      if (this.held(this.downKeys)) inputY += 1;

      if (inputX !== 0 && inputY !== 0) {
        const inv = 1 / Math.SQRT2;
        inputX *= inv;
        inputY *= inv;
      }

      const accel = PLAYER.acceleration * dt;
      const drag = PLAYER.drag * dt;

      if (inputX !== 0) {
        this.velocity.x += inputX * accel;
      } else {
        // Apply drag
        if (this.velocity.x > 0) {
          this.velocity.x = Math.max(0, this.velocity.x - drag);
        } else if (this.velocity.x < 0) {
          this.velocity.x = Math.min(0, this.velocity.x + drag);
        }
      }

      if (inputY !== 0) {
        this.velocity.y += inputY * accel;
      } else {
        if (this.velocity.y > 0) {
          this.velocity.y = Math.max(0, this.velocity.y - drag);
        } else if (this.velocity.y < 0) {
          this.velocity.y = Math.min(0, this.velocity.y + drag);
        }
      }

      // Clamp to max speed
      const maxSpeed = PLAYER.speed;
      const speed = Math.sqrt(this.velocity.x ** 2 + this.velocity.y ** 2);
      if (speed > maxSpeed) {
        this.velocity.x = (this.velocity.x / speed) * maxSpeed;
        this.velocity.y = (this.velocity.y / speed) * maxSpeed;
      }

      this.isMoving = Math.abs(this.velocity.x) > 10 || Math.abs(this.velocity.y) > 10;
    } else {
      // Locked - apply strong drag to stop
      this.velocity.x *= Math.max(0, 1 - PLAYER.drag * dt * 3);
      this.velocity.y *= Math.max(0, 1 - PLAYER.drag * dt * 3);
      this.isMoving = false;
    }

    // Apply velocity to physics sprite
    this.playerSprite.setVelocity(this.velocity.x, this.velocity.y);
    // Sync visual container to physics sprite
    this.player.container.setPosition(this.playerSprite.x, this.playerSprite.y);
    playerPos.set(this.playerSprite.x, this.playerSprite.y);

    // ========== ANIMATION CYCLES ==========
    if (!this.prefersReducedMotion) {
      if (this.isMoving && !locked) {
        this.walkCycle += dt * 8; // walk frequency
        this.idleCycle = 0;
      } else {
        this.idleCycle += dt * 1.5; // breathing frequency
        this.walkCycle = 0;
      }
    }

    this.animateAstronaut();

    // ========== NAME TAGS ==========
    for (const { tag, target } of this.nameTags) {
      tag.setPosition(target.x, target.y - target.height / 2 - 14);
    }
    this.player.nameTag.setPosition(this.player.container.x, this.player.container.y - this.player.container.height / 2 - 14);

    // ========== INTERACTION ZONE DETECTION ==========
    this.checkInteractionZones();

    // ========== CAMERA ROUNDING (already handled by setRoundPixels) ==========
  }

  private animateAstronaut() {
    const container = this.player.container;
    const body = this.player.body;
    const helmet = this.player.helmet;
    const visor = this.player.visor;
    const shadow = this.player.shadow;

    if (this.prefersReducedMotion) {
      // Reset to neutral
      body.setScale(1, 1);
      body.setPosition(0, 0);
      helmet.setPosition(0, -8);
      shadow.setScale(1, 1);
      return;
    }

    if (this.isMoving) {
      // Walk animation: bob + boot alternation
      const bob = Math.sin(this.walkCycle) * 3;
      const sway = Math.sin(this.walkCycle * 0.5) * 1.5;
      const squash = Math.abs(Math.sin(this.walkCycle)) * 0.08;

      body.setPosition(sway, bob);
      body.setScale(1 + squash, 1 - squash * 0.5);
      helmet.setPosition(sway, -8 + bob);
      shadow.setScale(1 + squash * 0.5, 1 - squash * 0.3);
      shadow.setPosition(sway, 18 + bob * 0.5);
    } else {
      // Idle breathing animation
      const breath = Math.sin(this.idleCycle) * 1.5;
      const slowSquash = Math.sin(this.idleCycle * 0.5) * 0.03;

      body.setPosition(0, breath);
      body.setScale(1 + slowSquash, 1 - slowSquash * 0.5);
      helmet.setPosition(0, -8 + breath);
      shadow.setScale(1 + slowSquash * 0.3, 1 - slowSquash * 0.2);
      shadow.setPosition(0, 18 + breath * 0.5);
    }

    // Visor highlight (always on top)
    visor.clear();
    visor.fillStyle(0xffffff, 0.18);
    visor.fillEllipse(-6, -14, 18, 10); // glass reflection
  }

  private checkInteractionZones() {
    const p = this.player.container;
    let found: InteractionZone | null = null;

    // Desk zone
    const desk = INTERACTION_ZONES.desk;
    if (p.x > desk.x - 40 && p.x < desk.x + desk.w + 40 && p.y > desk.y - 40 && p.y < desk.y + desk.h + 40) {
      found = desk;
    }

    // Sofa zone
    const sofa = INTERACTION_ZONES.sofa;
    if (!found && p.x > sofa.x - 40 && p.x < sofa.x + sofa.w + 40 && p.y > sofa.y - 40 && p.y < sofa.y + sofa.h + 40) {
      found = sofa;
    }

    // Globe zone
    const globe = INTERACTION_ZONES.globe;
    if (!found && p.x > globe.x - 40 && p.x < globe.x + globe.w + 40 && p.y > globe.y - 40 && p.y < globe.y + globe.h + 40) {
      found = globe;
    }

    if (found !== this.lastInteractionZone) {
      this.lastInteractionZone = found;
      nearDesk.set(Boolean(found), found ? found.label : 'interact');
      if (found) {
        this.showInteractionPrompt(found);
      } else {
        this.hideInteractionPrompt();
      }
    }
  }

  private addAmbientAnim(obj: Phaser.GameObjects.Image, anim: string, baseY: number) {
    this.ambientProps.push({ obj, anim, baseY, baseScale: obj.scaleX || 1, phase: Math.random() * Math.PI * 2 });
  }

  private updateDepth() {
    type Entry = { obj: Depthable; footY: number };
    const entries: Entry[] = [];

    // Furniture
    for (const f of this.furniture) {
      // Update footY for moving objects (player)
      const fy = f.obj === this.player.container ? f.obj.y + f.obj.height / 2 : f.footY;
      entries.push({ obj: f.obj, footY: fy });
    }

    // NPCs
    for (const npc of this.npcs) {
      entries.push({ obj: npc, footY: npc.y + npc.height / 2 });
    }

    // Sort by footY (lower on screen = higher depth = draws in front)
    entries.sort((a, b) => a.footY - b.footY);
    entries.forEach((e, i) => e.obj.setDepth(10 + i * 5));

    // Keep each NPC's contact shadow just under its sprite
    for (const s of this.npcShadows) {
      s.shadow.setPosition(s.npc.x, s.npc.y + s.npc.height * 0.4);
      s.shadow.setDepth(s.npc.depth - 1);
    }

    // Ambient animations
    for (const a of this.ambientProps) {
      if (a.anim === 'pulse') {
        a.phase += 0.015;
        a.obj.setAlpha(0.4 + Math.sin(a.phase) * 0.3);
        a.obj.setScale(a.baseScale * (1 + Math.sin(a.phase) * 0.02));
      } else if (a.anim === 'twinkle') {
        a.phase += 0.03;
        a.obj.setAlpha(0.6 + Math.sin(a.phase) * 0.4);
      } else if (a.anim === 'flicker') {
        a.phase += 0.08;
        // Random-ish flicker
        const flicker = Math.sin(a.phase * 7.3) * Math.sin(a.phase * 11.1);
        a.obj.setAlpha(0.85 + flicker * 0.15);
      }
    }
  }

  private addNameTag(name: string, target: Phaser.GameObjects.Sprite, isPlayer = false) {
    const tag = this.add
      .text(0, 0, name, {
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: '14px',
        color: isPlayer ? '#7fe7ff' : '#f0f4f8',
        stroke: '#0a0e1f',
        strokeThickness: 3,
        align: 'center',
        fontStyle: isPlayer ? 'bold' : 'normal',
      })
      .setOrigin(0.5, 1)
      .setDepth(9000);
    return tag;
  }

  private cleanup() {
    this.events.off('update');
    if (this.interactionPrompt) this.interactionPrompt.destroy();
  }
}