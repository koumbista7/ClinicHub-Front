import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Alerts } from './alerts/alerts';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Alerts],
  templateUrl: './app.html',
  styleUrls: ['./app.css']
})
export class App {
  protected readonly title = signal('clinic-front');
}
