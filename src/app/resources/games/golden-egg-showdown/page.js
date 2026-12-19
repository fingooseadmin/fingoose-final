import { createPageMetadata } from "@/lib/seo";
import PageSeo from "@/components/PageSeo";
import PageHero from "@/components/PageHero";
import Reveal from "@/components/Reveal";
import GoldenEggGame from "@/components/golden-egg/GoldenEggGame";
import "./card-game.css";

const title = "Golden Egg Showdown Card Game";
const description =
  "Play Golden Egg Showdown, a free FinGoose card game for 2–6 players. Answer financial literacy questions, collect Golden Eggs, and survive Silly Goose dares.";

export const metadata = createPageMetadata({
  title,
  description,
  path: "/resources/games/golden-egg-showdown"
});

const rules = [
  { emoji: "🃏", title: "Draw a card", text: "On your turn, tap the deck. Most cards are money questions on budgeting, credit, investing, taxes, and more." },
  { emoji: "🥚", title: "Get it right", text: "A correct answer earns 10 to 15 points. Every card explains the answer, so the whole table learns." },
  { emoji: "🪿", title: "Get it wrong", text: "Lose 5 points and draw a Silly Goose dare. Honking is encouraged." },
  { emoji: "✨", title: "Wild Golden Eggs", text: "About one card in nine is a Golden Egg: bonus points, steals, shields, double points, or a skipped turn." },
  { emoji: "🏆", title: "Win the nest", text: "First to the target score wins. If the round limit runs out, the highest score takes the crown." }
];

export default function CardGamePage() {
  return (
    <main id="main-content" tabIndex={-1} className="scrapbook-site card-game-page">
      <PageSeo title={title} description={description} path="/resources/games/golden-egg-showdown" parents={[{ name: "Resources", path: "/resources" }, { name: "Games", path: "/resources/games" }]} />
      <PageHero
        title="Golden Egg Showdown"
        description="A financial literacy card game for classrooms, clubs, and family game night."
        image="/assets/card-game/goose-strut.webp"
        primary="Play now"
        primaryHref="#play"
        secondary="How to play"
        secondaryHref="#how-to-play"
        tone="orange"
        caption="2–6 players · free · no sign-up"
      />

      <section className="section card-game-section" id="play">
        <div className="container">
          <GoldenEggGame />
        </div>
      </section>

      <section className="section" id="how-to-play">
        <div className="container">
          <Reveal className="scrapbook-section-heading">
            <span className="sticker-label sticker-orange">How to play</span>
            <div>
              <h2>Silly goose, serious money.</h2>
              <p>Built for one screen and a group. Put it on the board and pass turns around the room.</p>
            </div>
          </Reveal>
          <div className="card-game-rules">
            {rules.map((rule, index) => (
              <Reveal key={rule.title} delay={index * 60}>
                <article>
                  <span aria-hidden="true">{rule.emoji}</span>
                  <h3>{rule.title}</h3>
                  <p>{rule.text}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
