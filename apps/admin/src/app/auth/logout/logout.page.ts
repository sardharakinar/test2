import { Component, OnInit, inject } from '@angular/core';
import { Session } from '../../core/session.service';
import { Loading } from '../../shared/ui';

@Component({ selector: 'jh-logout', imports: [Loading], template: '<jh-loading />' })
export class LogoutPage implements OnInit {
  private session = inject(Session);
  ngOnInit() {
    this.session.logout();
  }
}
