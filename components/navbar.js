// The menu at the top. Every page shares it, so a change here shows up everywhere.
class Navbar extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <nav class="menu" aria-label="Main">
        <a class="name" href="index.html">Gamu Mhere</a>
        <div>
          <a href="index.html#about">About</a>
          <a href="index.html#projects">Projects</a>
          <a href="index.html#experience">Experience</a>
          <a href="index.html#skills">Skills</a>
          <a href="index.html#contact">Contact</a>
        </div>
      </nav>`;
  }
}
customElements.define('custom-navbar', Navbar);
