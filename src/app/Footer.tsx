import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer>
      <div className="foot">
        <div className="foot-brand">
          <a className="brand" href="#/">
            <Logo />
            <span>FloodCommons</span>
          </a>
          <p>Flood adaptation options for homes on the Lagos waterfront.</p>
        </div>
        <nav aria-label="Use the app">
          <h2>Use it</h2>
          <a href="#/assess">Check a house</a>
          <a href="#/records">Saved records</a>
        </nav>
        <nav aria-label="Learn more">
          <h2>Learn more</h2>
          <a href="#/home/how">How it works</a>
          <a href="#/home/rules">The rules</a>
          <a href="#/home/data">Your data</a>
          <a href="#/home/limits">What it will not do</a>
        </nav>
        <address className="foot-contact">
          <h2>Contact</h2>
          <a href="mailto:glorious217@gmail.com">glorious217@gmail.com</a>
          <a href="tel:+2349035977820">0903 597 7820</a>
          <span>Lagos, Nigeria</span>
        </address>
      </div>
      <p className="foot-end">© 2026 FloodCommons</p>
    </footer>
  );
}
