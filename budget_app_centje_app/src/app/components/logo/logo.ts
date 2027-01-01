import { Component } from '@angular/core';

// Het logo: een munt in de vorm van een C met een hartje dat af en toe klopt
@Component({
  selector: 'app-logo',
  host: { style: 'display:contents' },
  template: `<svg class="logo kalm" viewBox="0 0 200 200" aria-hidden="true"><g class="munt"><path class="boog" d="M153 47A75 75 0 1 0 153 153"/><g class="hart"><use href="#hart" width="200" height="200"/></g></g></svg>`,
})
export class Logo {}
