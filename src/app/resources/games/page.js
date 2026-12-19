import Image from "next/image";
import Link from "next/link";
import { createPageMetadata } from "@/lib/seo";
import PageSeo from "@/components/PageSeo";
import PageHero from "@/components/PageHero";
import Icon from "@/components/Icon";
import Reveal from "@/components/Reveal";
import "./games.css";

const title = "Financial Literacy Games";
const description =
  "Free FinGoose browser games for classrooms and game night. Practice budgeting, credit, investing, and taxes while you play.";

export const metadata = createPageMetadata({ title, description, path: "/resources/games" });

// Add a new game by adding an entry here and a page under /resources/games/<slug>.
const games = [
  {
    slug: "golden-egg-showdown",
    title: "Golden Egg Showdown",
    tagline: "Money trivia card game",
    copy: "Draw cards, answer money questions, grab Golden Egg power-ups, and survive Silly Goose dares.",
    image: "/assets/card-game/card-back.webp",
    imageSize: [480, 736],
    meta: ["2–6 players", "Grades 5–12", "15–30 min"],
    tone: "gold"
  }
];

export default function GamesPage() {
  return (
    <main id="main-content" tabIndex={-1} className="scrapbook-site games-page">
      <PageSeo title={title} description={description} path="/resources/games" type="CollectionPage" parents={[{ name: "Resources", path: "/resources" }]} />
      <PageHero
        title="Games"
        description="Free money games you can play right in the browser. No downloads, no sign-ups."
        image="/assets/card-game/goose-strut.webp"
        primary="Play Golden Egg Showdown"
        primaryHref="/resources/games/golden-egg-showdown"
        secondary="See all games"
        secondaryHref="#arcade"
        tone="orange"
        caption="More games on the way"
      />

      <section className="section" id="arcade">
        <div className="container">
          <Reveal className="scrapbook-section-heading">
            <span className="sticker-label sticker-orange">The arcade</span>
            <div>
              <h2>Pick a game.</h2>
              <p>Great on the classroom board, a club laptop, or a phone passed around the table.</p>
            </div>
          </Reveal>

          <div className="games-grid">
            {games.map((game, index) => (
              <Reveal key={game.slug} delay={index * 80}>
                <Link className={`game-tile game-tile-${game.tone}`} href={`/resources/games/${game.slug}`}>
                  <span className="game-tile-art">
                    <Image alt="" src={game.image} width={game.imageSize[0]} height={game.imageSize[1]} sizes="160px" />
                  </span>
                  <span className="game-tile-copy">
                    <span className="game-tile-tag">{game.tagline}</span>
                    <h3>{game.title}</h3>
                    <p>{game.copy}</p>
                    <span className="game-tile-meta">
                      {game.meta.map((item) => <span key={item}>{item}</span>)}
                    </span>
                    <span className="game-tile-play">
                      Play now <Icon name="arrow" size={18} />
                    </span>
                  </span>
                </Link>
              </Reveal>
            ))}
            <Reveal delay={games.length * 80}>
              <div className="game-tile game-tile-soon" aria-label="More games coming soon">
                <span className="game-tile-art game-tile-mystery" aria-hidden="true">?</span>
                <span className="game-tile-copy">
                  <span className="game-tile-tag">Coming soon</span>
                  <h3>More games are hatching</h3>
                  <p>New FinGoose games are in the nest. Check back soon.</p>
                </span>
              </div>
            </Reveal>
          </div>
        </div>
      </section>
    </main>
  );
}
