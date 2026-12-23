// The strip at the bottom. Every page shares it.
class CustomFooter extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <footer><div class="wrap">
        <span>&copy; ${new Date().getFullYear()} Gamu Mhere. All rights reserved.</span>
        <span>
          <a href="https://www.linkedin.com/in/gamuchiraimhere" target="_blank" rel="noopener">LinkedIn</a> &nbsp;
          <a href="https://github.com/gamurrrrr" target="_blank" rel="noopener">GitHub</a> &nbsp;
          <a href="mailto:gamu.mhere@gmail.com">Email</a>
        </span>
      </div></footer>`;
  }
}
customElements.define('custom-footer', CustomFooter);
