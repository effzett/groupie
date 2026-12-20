import './style.css';
import { APP_VERSION } from './version';

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <header class="kopf">
    <h1 class="wortmarke" aria-label="Groupie"><span>Gr</span><img src="./logo-symbol.svg" alt="" /><span>upie</span></h1>
    <p class="motto">Hauptsache, die Gruppe stimmt.</p>
    <p class="hinweis">Version ${APP_VERSION} – im Aufbau</p>
  </header>
`;
