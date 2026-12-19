// Wild cards for Golden Egg Showdown.

export const GOLDEN_EGG_CHANCE = 1 / 9;
export const WRONG_PENALTY = 5;

export const gooseArt = Array.from({ length: 10 }, (_, i) => `/assets/card-game/goose-${String(i + 1).padStart(2, "0")}.webp`);

export const dares = [
  { text: "Do a goose dance for 5 seconds!", emoji: "💃" },
  { text: "Say “I LOVE BUDGETING!” in your most dramatic voice!", emoji: "🎭" },
  { text: "Walk like a goose until your next turn!", emoji: "🚶" },
  { text: "HONK loudly 3 times!", emoji: "📢" },
  { text: "Spin in a circle while flapping your arms!", emoji: "🔄" },
  { text: "Speak in a goose voice until your next turn!", emoji: "🗣️" },
  { text: "Do your best goose impression!", emoji: "🎬" },
  { text: "Share your favorite money-saving tip in a silly voice!", emoji: "💰" },
  { text: "Stand on one leg like a goose for 10 seconds!", emoji: "🦩" },
  { text: "Make up a short song about saving money!", emoji: "🎵" },
  { text: "Waddle to the snack table and back!", emoji: "🍿" },
  { text: "Give everyone a high-five while honking!", emoji: "🖐️" }
];

// `target: true` means the player picks an opponent before claiming.
export const goldenEggs = [
  { id: "bonus", title: "Golden Egg Bonus", description: "You found a golden egg. +15 points!", points: 15, emoji: "🥚✨" },
  { id: "steal", title: "Egg Thief", description: "Steal up to 10 unbanked points from a player of your choice.", points: 10, emoji: "🦊🥚", target: true },
  { id: "double", title: "Double Egg", description: "Your next correct answer is worth double points.", points: 0, emoji: "🥚🥚" },
  { id: "skip", title: "Goose Attack", description: "Pick a player. They skip their next turn.", points: 0, emoji: "🪿💨", target: true },
  { id: "rotten", title: "Rotten Egg", description: "Oh no! Everyone loses 5 unbanked points.", points: -5, emoji: "🥚💀" },
  { id: "shield", title: "Golden Shield", description: "You're immune to your next Silly Goose dare.", points: 0, emoji: "🛡️" },
  { id: "nest", title: "Nest Egg", description: "Bank 10 points. Banked points can't be stolen or lost.", points: 10, emoji: "🪺" },
  { id: "parade", title: "Goose Parade", description: "Everyone does a goose dance! You get +5 points.", points: 5, emoji: "🪿🪿🪿" }
];

export const cheers = [
  { text: "YIPPEE!", emoji: "🎉" },
  { text: "Smart goose!", emoji: "🧠" },
  { text: "Let's GOOO!", emoji: "🚀" },
  { text: "Genius move!", emoji: "⭐" },
  { text: "Golden answer!", emoji: "🥚" }
];

export const groans = [
  { text: "HONK HONK!", emoji: "😳" },
  { text: "Goose goofed!", emoji: "😵" },
  { text: "Oh no!", emoji: "😬" },
  { text: "Whoopsie!", emoji: "🫣" }
];

export const playerColors = ["#3c4cba", "#ff8209", "#1f9d6b", "#b23ac9", "#e0405b", "#0b8fb3"];

export const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
