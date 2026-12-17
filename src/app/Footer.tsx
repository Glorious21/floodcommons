import { Logo } from "./Logo";

/** Shown in the footer once it is filled in. Leave empty rather than publish an address nobody reads. */
const CONTACT_EMAIL = "";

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
        {CONTACT_EMAIL && (
          <div className="foot-contact">
            <h2>Contact</h2>
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </div>
        )}
      </div>
      <p className="foot-end">© 2026 FloodCommons</p>
    </footer>
  );
}
