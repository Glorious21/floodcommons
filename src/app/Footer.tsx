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
          <a href="#/assess">Describe your house</a>
          <a href="#/records">Saved records</a>
          <a href="#/assistant">Ask the assistant</a>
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
          <div>
            <a href="mailto:glorious217@gmail.com" aria-label="Send an email" title="Send an email">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 5h18v14H3zM3 6l9 7 9-7" />
              </svg>
            </a>
            <a href="tel:+2349035977820" aria-label="Call" title="Call">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 3h4l2 5-2.5 1.500a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z" />
              </svg>
            </a>
          </div>
          <p>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 21s7-6.500 7-12a7 7 0 0 0-14 0c0 5.500 7 12 7 12zM12 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z" />
            </svg>
            Lagos, Nigeria
          </p>
        </address>
      </div>
      <p className="foot-end">© 2026 FloodCommons</p>
    </footer>
  );
}
