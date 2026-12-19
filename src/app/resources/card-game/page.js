// The card game moved to /resources/games/golden-egg-showdown/. Keep old links working.
const target = "/resources/games/golden-egg-showdown/";

export const metadata = {
  title: "Golden Egg Showdown has moved",
  robots: { index: false, follow: true },
  alternates: { canonical: `https://fingoose.com${target}` }
};

export default function CardGameRedirect() {
  return (
    <main id="main-content" tabIndex={-1} className="scrapbook-site">
      <meta httpEquiv="refresh" content={`0; url=${target}`} />
      <section className="section">
        <div className="container">
          <h1>The card game has moved.</h1>
          <p>
            <a href={target}>Play Golden Egg Showdown</a>
          </p>
        </div>
      </section>
    </main>
  );
}
