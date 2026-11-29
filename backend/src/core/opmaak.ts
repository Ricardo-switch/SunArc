/**
 * Eén datumopmaak per taal, tijdzone en vorm, bewaard.
 *
 * Een nieuwe `Intl.DateTimeFormat` maken is traag: op de NAS ruim een halve
 * milliseconde, tegen een paar honderdste voor het opmaken zelf. Wie een jaar
 * per uur doorloopt (8760 keer, de batterijsom zelfs zeven keer), legt de hele
 * dienst zo een halve minuut stil; elk ander verzoek wacht dan mee. Daarom
 * maakt elke vorm er hier één, en hergebruikt hem.
 *
 * Een onbekende tijdzone werpt hier, net als `new Intl.DateTimeFormat`.
 */

const bewaard = new Map<string, Intl.DateTimeFormat>();

export function opmaak(locale: string | undefined, opties: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const sleutel = `${locale ?? ''}|${JSON.stringify(opties)}`;
  let f = bewaard.get(sleutel);
  if (f == null) {
    f = new Intl.DateTimeFormat(locale, opties);
    // Een paar honderd vormen is ruim; daarboven opnieuw beginnen, zodat het nooit eindeloos groeit.
    if (bewaard.size >= 500) bewaard.clear();
    bewaard.set(sleutel, f);
  }
  return f;
}

/**
 * De dag als `JJJJ-MM-DD`, in de tijdzone van de dienst, om te bewaren.
 * Zonder taalopmaak: Node in de add-on kent alleen Engels en schrijft ook
 * sv-SE en en-CA als 11/29/2026 (besluit 362).
 */
export function dagVan(ms: number): string {
  const d = new Date(ms);
  const twee = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${twee(d.getMonth() + 1)}-${twee(d.getDate())}`;
}
