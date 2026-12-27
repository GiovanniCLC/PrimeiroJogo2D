// Times no formato de import do Showdown (o mesmo do Teambuilder).
// Formato padrão (legado, quando o cliente não envia `format`). O jogo novo manda o formato do save (FormatPolicyEngine).
export const FORMAT = 'gen9customgame@@@!Team Preview,HP Percentage Mod';

export const PARTY = `
Torchic
Ability: Blaze
Level: 10
- Scratch
- Ember
- Growl
- Quick Attack

Mudkip
Ability: Torrent
Level: 9
- Tackle
- Water Gun
- Growl
- Mud-Slap

Taillow
Ability: Guts
Level: 9
- Peck
- Quick Attack
- Growl
- Focus Energy
`.trim();

// Encontros selvagens (chave = nome enviado pelo cliente em src/data/encounters.js)
export const WILD = {
  Zigzagoon: `
Zigzagoon
Ability: Pickup
Level: 5
- Tackle
- Growl
- Tail Whip
- Headbutt
`.trim(),
  Poochyena: `
Poochyena
Ability: Run Away
Level: 5
- Tackle
- Howl
- Sand-Attack
- Bite
`.trim(),
  Wurmple: `
Wurmple
Ability: Shield Dust
Level: 4
- Tackle
- String Shot
- Poison Sting
`.trim(),
  Taillow: `
Taillow
Ability: Guts
Level: 5
- Peck
- Growl
- Focus Energy
- Quick Attack
`.trim(),
};
