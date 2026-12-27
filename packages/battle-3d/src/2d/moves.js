// Tipos de golpe (o request do Showdown não informa o tipo) — tabela compacta Gen 3.
import { toId } from '@aventura/core/battle/protocol.js';

const RAW = {
  Normal: `Tackle,Scratch,Pound,Growl,Tail Whip,Leer,Quick Attack,Headbutt,Slam,Body Slam,Take Down,Double-Edge,Hyper Beam,Strength,Cut,Swift,Slash,Fury Swipes,Fury Attack,Double Slap,Comet Punch,Mega Punch,Mega Kick,Horn Attack,Stomp,Rage,Defense Curl,Smokescreen,Focus Energy,Sharpen,Swords Dance,Screech,Supersonic,Sing,Lovely Kiss,Whirlwind,Roar,Bide,Minimize,Recover,Soft-Boiled,Milk Drink,Substitute,Protect,Endure,Facade,Return,Frustration,Hidden Power,Covet,Tri Attack,Uproar,Endeavor,Flail,Fake Out,Sketch,Splash,Yawn,Charm,Growth,Harden,Constrict,Wrap,Bind,Thrash,Spit Up,Swallow,Stockpile,Rapid Spin,Odor Sleuth,Foresight,Belly Drum,Dizzy Punch,Egg Bomb,Explosion,Selfdestruct,Self-Destruct,Sonic Boom,Super Fang,Strength,Tickle,Torment,Flatter,Swagger,Attract,Captivate,Camouflage,Conversion,Lock-On,Mind Reader,Mimic,Metronome,Mirror Move,Transform,Sleep Talk,Snore,Present,Pay Day,Last Resort,Refresh,Safeguard,Slack Off,Double Team,Skull Bash,Razor Wind,Struggle,Sweet Scent,Sweet Kiss,Memento,Assist,Wish,Helping Hand,Follow Me,Brick Break,Spike Cannon,Tail Glow,Lick`,
  Fire: 'Ember,Flamethrower,Fire Blast,Fire Spin,Flame Wheel,Fire Punch,Will-O-Wisp,Heat Wave,Sacred Fire,Eruption,Blaze Kick,Overheat,Sunny Day,Flare Blitz',
  Water: 'Water Gun,Bubble,BubbleBeam,Bubble Beam,Surf,Hydro Pump,Waterfall,Dive,Clamp,Crabhammer,Withdraw,Rain Dance,Muddy Water,Water Sport,Whirlpool,Water Spout,Octazooka,Aqua Ring',
  Grass: 'Vine Whip,Razor Leaf,Absorb,Mega Drain,Giga Drain,Leech Seed,Stun Spore,Sleep Powder,Poison Powder,Solar Beam,Synthesis,Spore,Cotton Spore,Petal Dance,Needle Arm,Ingrain,Grass Whistle,Leaf Blade,Magical Leaf,Bullet Seed,Frenzy Plant,Aromatherapy',
  Electric: 'Thunder Shock,ThunderShock,Thunderbolt,Thunder,Thunder Wave,Spark,Shock Wave,Charge,Volt Tackle,Zap Cannon,Thunder Punch',
  Ice: 'Ice Beam,Blizzard,Powder Snow,Aurora Beam,Ice Punch,Icy Wind,Haze,Mist,Ice Ball,Sheer Cold,Hail,Frost Breath',
  Fighting: 'Karate Chop,Low Kick,Double Kick,Jump Kick,High Jump Kick,Hi Jump Kick,Rolling Kick,Submission,Seismic Toss,Cross Chop,Dynamic Punch,Focus Punch,Vital Throw,Sky Uppercut,Revenge,Superpower,Counter,Mach Punch,Arm Thrust,Bulk Up,Detect,Reversal,Triple Kick,Rock Smash,Close Combat,Force Palm',
  Poison: 'Poison Sting,Acid,Sludge,Sludge Bomb,Smog,Toxic,Poison Gas,Poison Fang,Poison Tail,Acid Armor,Cross Poison,Venoshock',
  Ground: 'Earthquake,Dig,Mud-Slap,Mud Shot,Mud Sport,Sand Tomb,Magnitude,Fissure,Bone Club,Bonemerang,Spikes,Sand-Attack,Sand Attack,Bone Rush',
  Flying: 'Peck,Wing Attack,Gust,Fly,Drill Peck,Aerial Ace,Sky Attack,Air Cutter,Aeroblast,Feather Dance,FeatherDance,Bounce,Tailwind',
  Psychic: 'Confusion,Psychic,Psybeam,Hypnosis,Meditate,Agility,Teleport,Barrier,Light Screen,Reflect,Amnesia,Kinesis,Dream Eater,Calm Mind,Rest,Psycho Boost,Future Sight,Extrasensory,Cosmic Power,Trick,Role Play,Imprison,Skill Swap,Psywave,Synchronoise,Heal Block,Recycle,Gravity',
  Bug: 'String Shot,Leech Life,Pin Missile,Twineedle,Fury Cutter,Megahorn,Signal Beam,Silver Wind,Spider Web,Bug Bite,Bug Buzz',
  Rock: 'Rock Throw,Rock Slide,Rock Tomb,Ancient Power,Rollout,Rock Blast,Sandstorm,Rock Polish,Wide Guard',
  Ghost: 'Night Shade,Shadow Ball,Confuse Ray,Curse,Spite,Grudge,Destiny Bond,Nightmare,Astonish,Shadow Punch,Shadow Sneak',
  Dragon: 'Dragon Rage,Outrage,Dragon Claw,Dragonbreath,Dragon Breath,Dragon Dance,Twister,Hydro Cannon',
  Dark: 'Bite,Crunch,Faint Attack,Pursuit,Thief,Knock Off,Beat Up,Taunt,Snatch,Scary Face,Fake Tears,Nasty Plot,Sucker Punch,Pursuit,Payback',
  Steel: 'Metal Claw,Steel Wing,Iron Tail,Meteor Mash,Metal Sound,Iron Defense,Doom Desire,Gyro Ball,Flash Cannon,Bullet Punch,Metal Burst',
};
// Alguns nomes acima ficaram em Normal por engano de agrupamento (golpes de outro tipo) — correções explícitas:
const FIX = { 'brick break': 'Fighting', lick: 'Ghost', 'scary face': 'Normal', 'tail glow': 'Bug', 'sweet scent': 'Normal',
  'fury cutter': 'Bug', pursuit: 'Dark', 'extrasensory': 'Psychic', 'flatter': 'Dark', 'torment': 'Dark', 'memento': 'Dark', 'mirror move': 'Flying',
  'sketch': 'Normal', 'sleep talk': 'Normal', 'sandstorm': 'Rock', 'hail': 'Ice' };

const TYPE_OF = {};
for (const [type, list] of Object.entries(RAW)) {
  for (const n of list.split(',')) { const id = toId(n); if (!(id in TYPE_OF)) TYPE_OF[id] = type; }
}
for (const [n, t] of Object.entries(FIX)) TYPE_OF[toId(n)] = t;

export const TYPE_PT = {
  Normal: 'NORMAL', Fire: 'FOGO', Water: 'ÁGUA', Grass: 'PLANTA', Electric: 'ELÉTRICO', Ice: 'GELO', Fighting: 'LUTADOR',
  Poison: 'VENENO', Ground: 'TERRA', Flying: 'VOADOR', Psychic: 'PSÍQUICO', Bug: 'INSETO', Rock: 'PEDRA', Ghost: 'FANTASMA',
  Dragon: 'DRAGÃO', Dark: 'SOMBRIO', Steel: 'AÇO',
};

/** Tipo (inglês) do golpe, ou null se desconhecido. */
export const moveType = (name) => TYPE_OF[toId(name)] || null;
export const moveTypePt = (name) => { const t = moveType(name); return t ? TYPE_PT[t] : '???'; };
