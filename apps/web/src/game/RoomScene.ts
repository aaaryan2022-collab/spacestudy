import * as Phaser from 'phaser';
import { WORLD, WALLS, DESK_ZONE, PLAYER, NPCS, PROPS, propFootY, getPlayerName, getPlayerTexture } from './layout';
import { focusTimer } from './timer-store';
import { nearDesk } from './signals';

type Depthable = Phaser.GameObjects.Image | Phaser.Physics.Arcade.Sprite;

/**
 * The study-room scene: floor/walls art, furniture, the local astronaut
 * (NovaDreamer), two placeholder NPCs, WASD movement with wall collisions,
 * y-based depth sorting, and a "Press E" trigger at the desk.
 *
 * Timer logic lives in the shared FocusTimerStore (the React HUD reads it
 * too); this scene only starts/pauses/resumes it via the E key and reads its
 * status to lock movement.
 */
export class RoomScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private npcs: Phaser.Physics.Arcade.Sprite[] = [];
  private nameTags: { tag: Phaser.GameObjects.Text; target: Phaser.GameObjects.Sprite }[] = [];
  private furniture: { obj: Phaser.GameObjects.Image; footY: number }[] = [];
  private upKeys: Phaser.Input.Keyboard.Key[] = [];
  private downKeys: Phaser.Input.Keyboard.Key[] = [];
  private leftKeys: Phaser.Input.Keyboard.Key[] = [];
  private rightKeys: Phaser.Input.Keyboard.Key[] = [];

  constructor() {
    super('room');
  }

  preload() {
    const load = (key: string) => this.load.image(key, `/game/${key}.png`);
    load('room_bg');
    load(PLAYER.texture);
    for (const n of NPCS) load(n.texture);
    for (const p of PROPS) load(p.key);
  }

  create() {
    this.physics.world.setBounds(0, 0, WORLD.width, WORLD.height);

    this.add.image(0, 0, 'room_bg').setOrigin(0, 0).setDepth(0);

    // Solid, collision-only rectangles: room walls + furniture footprints.
    const solids: Phaser.Physics.Arcade.StaticBody[] = [];
    for (const w of WALLS) {
      solids.push(this.physics.add.staticBody(w.x, w.y, w.w, w.h));
    }
    for (const p of PROPS) {
      if (p.body) solids.push(this.physics.add.staticBody(p.x, p.y, p.body.w, p.body.h));
    }

    // Furniture sprites (decorative) + their feet-y for depth sorting.
    this.furniture = PROPS.map((p) => ({
      obj: this.add.image(p.x, p.y, p.key),
      footY: propFootY(p),
    }));

    // NPCs — immovable bodies so the player can't push them.
    for (const n of NPCS) {
      const npc = this.physics.add.sprite(n.x, n.y, n.texture);
      const body = npc.body as Phaser.Physics.Arcade.Body;
      body.immovable = true;
      body.allowGravity = false;
      this.npcs.push(npc);
      this.nameTags.push({ tag: this.addNameTag(n.name, npc), target: npc });
    }

    // Local player (name + texture from authenticated user).
    this.player = this.physics.add.sprite(PLAYER.startX, PLAYER.startY, getPlayerTexture());
    const pbody = this.player.body as Phaser.Physics.Arcade.Body;
    pbody.allowGravity = false;
    pbody.collideWorldBounds = true;
    this.nameTags.push({ tag: this.addNameTag(getPlayerName(), this.player, true), target: this.player });

    // Collisions: player vs each wall/furniture static body, and vs NPCs.
    for (const body of solids) {
      this.physics.add.collider(this.player, body);
    }
    for (const npc of this.npcs) this.physics.add.collider(this.player, npc);

    this.setupInput();
    this.events.on('update', () => this.updateDepth());
  }

  private addNameTag(name: string, target: Phaser.GameObjects.Sprite, isPlayer = false) {
    const tag = this.add
      .text(0, 0, name, {
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: '15px',
        color: isPlayer ? '#7fe7ff' : '#f0f4f8',
        stroke: '#0a0e1f',
        strokeThickness: 3,
        align: 'center',
        fontStyle: isPlayer ? 'bold' : 'normal',
      })
      .setOrigin(0.5, 1)
      .setDepth(9000);
    target.setDepth(9001);
    return tag;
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
    // Prevent the arrows/WASD from scrolling the page while playing.
    const capture: number[] = [K.W, K.A, K.S, K.D, K.UP, K.DOWN, K.LEFT, K.RIGHT, K.E];
    for (const c of capture) kb.addCapture(c);

    this.events.on(Phaser.Input.Keyboard.Events.KEY_DOWN, (key: Phaser.Input.Keyboard.Key) => {
      if (key === e && nearDesk.isNear) {
        const status = focusTimer.read().status;
        if (status === 'idle') focusTimer.start();
        else if (status === 'paused') focusTimer.resume();
      }
    });
  }

  private held(keys: Phaser.Input.Keyboard.Key[]): boolean {
    return keys.some((k) => k.isDown);
  }

  override update() {
    const status = focusTimer.read().status;
    const locked = status === 'running';

    let vx = 0;
    let vy = 0;
    if (!locked) {
      if (this.held(this.leftKeys)) vx -= 1;
      if (this.held(this.rightKeys)) vx += 1;
      if (this.held(this.upKeys)) vy -= 1;
      if (this.held(this.downKeys)) vy += 1;
    }
    if (vx !== 0 && vy !== 0) {
      const inv = 1 / Math.SQRT2;
      vx *= inv;
      vy *= inv;
    }
    this.player.setVelocity(vx * PLAYER.speed, vy * PLAYER.speed);

    // Keep the name tags riding above their sprites.
    for (const { tag, target } of this.nameTags) {
      tag.setPosition(target.x, target.y - target.height / 2 - 14);
    }

    // "Press E" proximity to the desk.
    const z = DESK_ZONE;
    const p = this.player;
    const pad = 50;
    nearDesk.set(
      p.x > z.x - pad && p.x < z.x + z.w + pad &&
      p.y > z.y - pad && p.y < z.y + z.h + pad
    );
  }

  /** Y-sort characters and furniture so things lower on screen draw in front. */
  private updateDepth() {
    type Entry = { obj: Depthable; footY: number };
    const entries: Entry[] = this.furniture.map((f) => ({ obj: f.obj, footY: f.footY }));
    for (const npc of this.npcs) entries.push({ obj: npc, footY: npc.y + npc.height / 2 });
    entries.push({ obj: this.player, footY: this.player.y + this.player.height / 2 });

    entries.sort((a, b) => a.footY - b.footY);
    entries.forEach((e, i) => e.obj.setDepth(10 + i * 5));
  }
}
