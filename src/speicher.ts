/**
 * Browser-Speicher (localStorage) je App-Ordner getrennt.
 * localStorage gilt für die ganze Domain – ohne Präfix würden sich groupie/groupie/, groupie/test/ und
 * groupie/test2/ ihre Einstellungen teilen. Der Präfix ist der Ordner der App, z. B. „/groupie/test2/“.
 * Alte Einträge ohne Präfix (bis Version 0.14) werden beim ersten Lesen übernommen.
 */
export function ordner(): string {
  try { return new URL('./', location.href).pathname; } catch { return '/'; }
}

export function lesen(schluessel: string): string | null {
  try {
    const neu = localStorage.getItem(ordner() + schluessel);
    if (neu !== null) return neu;
    const alt = localStorage.getItem(schluessel);
    if (alt !== null) localStorage.setItem(ordner() + schluessel, alt); // einmalig übernehmen
    return alt;
  } catch { return null; }
}

export function schreiben(schluessel: string, wert: string): void {
  try { localStorage.setItem(ordner() + schluessel, wert); } catch { /* kein Speicher – egal */ }
}
