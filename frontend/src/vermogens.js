/*
 * De netmeter en de omvormers (testerronde, november 2026): welke sensor zegt
 * wat er nu van en naar het net gaat, en welke omvormers samen de opbrengst
 * van nu zijn. Voor Inrichten en Energie samen. De dienst zoekt de sensoren
 * in W en kW (`api/aansluiting`, veld `vermogens`, met wat ze nu zeggen); deze
 * kant zet ze neer en zet de keuze in de antwoorden (`netmeter`, `omvormers`).
 * Leeg is: wat de regeling nu gebruikt (`inGebruik`).
 */
'use strict';

const vermogens = (() => {
  const { esc } = app;
  const t = (k, p) => window.taal.t(k, p);
  const watt = (w) => (w == null ? t('vermogens.niets') : Math.abs(w) >= 1000 ? `${(w / 1000).toLocaleString(window.taal.locale, { maximumFractionDigits: 1 })} kW` : `${Math.round(w).toLocaleString(window.taal.locale)} W`);

  const lijst = (info) => info?.vermogens ?? [];
  const van = (info, id) => lijst(info).find((v) => v.id === id) ?? null;
  /** Een omvormer heet naar zijn apparaat in Home Assistant (ronde Energie); de sensor alleen als het apparaat er twee heeft. */
  const omvNaam = (info, v, alle = lijst(info)) => {
    if (!v.apparaat) return v.naam;
    const zelfde = alle.filter((x) => x.apparaat === v.apparaat && (x.rol === 'zon' || !geenOmvormer(x)));
    return zelfde.length > 1 ? `${v.apparaat} · ${v.naam}` : v.apparaat;
  };

  /** De netmeter zoals hij nu geldt: de keuze van de bewoner, anders wat de regeling gebruikt. */
  const netNu = (info, a) => a?.netmeter ?? info?.antwoorden?.netmeter ?? info?.inGebruik?.netmeter ?? null;
  const zonNu = (info, a) => {
    const gekozen = a?.omvormers ?? info?.antwoorden?.omvormers ?? [];
    return gekozen.length ? gekozen : info?.inGebruik?.omvormers ?? [];
  };

  /**
   * Wat nooit een omvormer is (ronde Energie): de netmeter en zijn fasen, een
   * laadpaal, en het piekvermogen (wat de panelen hooguit kunnen, geen opbrengst van nu).
   */
  const geenOmvormer = (v) => v.rol === 'net' || v.rol === 'terug'
    || /laad|charg|wallbox|easee|zaptec|evcc|alfen|peblar|(?:^|_)p1(?:_|$)|fase|phase|(?:^|_)l[123](?:_|$)|peak|piek/i.test(`${v.id} ${v.naam}`.replace(/\s+/g, '_'));

  /** Een keuzelijst: eerst wat op deze rol lijkt, dan de rest; met wat elke sensor nu zegt. */
  function keuze(info, attrs, label, rol, huidig, leeg, zonder = []) {
    const vrij = lijst(info).filter((v) => !zonder.includes(v.id) && (rol !== 'zon' || v.rol === 'zon' || !geenOmvormer(v)));
    // Geen andere omvormer om bij te kiezen: dan geen lege lijst (ronde Energie).
    if (rol === 'zon' && zonder.length && !vrij.length) return '';
    const opt = (v) => `<option value="${esc(v.id)}" ${v.id === huidig ? 'selected' : ''}>${esc(`${rol === 'zon' ? omvNaam(info, v) : v.naam} · ${watt(v.w)}`)}</option>`;
    const past = vrij.filter((v) => v.rol === rol);
    const rest = vrij.filter((v) => v.rol !== rol);
    const opties = past.length && rest.length
      ? `<optgroup label="${esc(t('w.pastHierbij'))}">${past.map(opt).join('')}</optgroup><optgroup label="${esc(t('w.andereSensoren'))}">${rest.map(opt).join('')}</optgroup>`
      : vrij.map(opt).join('');
    return `<label class="veldnaam">${esc(label)}<select class="invoer" ${attrs}>${leeg != null ? `<option value="" ${huidig ? '' : 'selected'}>${esc(leeg)}</option>` : ''}${opties}</select></label>`;
  }

  /** Van en naar het net: één sensor die onder nul gaat, of twee (afname en teruglevering). */
  function netBlok(info, a) {
    if (!lijst(info).length) return `<p class="uitleg">${esc(t('vermogens.geenSensoren'))}</p>`;
    const net = netNu(info, a);
    const afname = net ? van(info, net.afname) : null;
    const terug = net?.terug ? van(info, net.terug) : null;
    const nu = afname && afname.w != null && (!net.terug || terug?.w != null) ? afname.w - (terug?.w ?? 0) : null;
    const stand = !net ? '' : nu == null
      ? `<p class="mini">${esc(t('vermogens.netGeeftNiets'))}</p>`
      : `<p class="mini">${esc(t(nu < 0 ? 'vermogens.netTerug' : 'vermogens.netAf', { w: watt(Math.abs(nu)) }))}</p>`;
    return `<p class="uitleg">${esc(t('vermogens.netUitleg'))}</p>
      ${keuze(info, 'data-netmeter="afname"', t('w.vanHetNet2'), 'net', net?.afname ?? null, net ? null : t('vermogens.kies'))}
      ${net ? keuze(info, 'data-netmeter="terug"', t('vermogens.naarNet'), 'terug', net.terug, t('vermogens.zitErin'), [net.afname]) : ''}
      ${stand}
      <p class="mini">${esc(t('vermogens.netHint'))}</p>`;
  }

  /**
   * De tellers van de opbrengst bij de gekozen omvormers (ronde Energie): wat
   * Home Assistant bij hetzelfde apparaat heeft, plus wat de bewoner er zelf
   * bij koos. `tellers` is wat nu telt; geeft de nieuwe lijst.
   */
  function tellersBij(info, a, tellers) {
    const auto = new Set(lijst(info).map((v) => v.teller).filter(Boolean));
    const bij = zonNu(info, a).map((id) => van(info, id)?.teller).filter(Boolean);
    return [...new Set([...bij, ...tellers.filter((id) => !auto.has(id))])];
  }

  /**
   * De omvormers: elk met wat hij nu levert, en samen opgeteld. Met `zon`
   * (Energie) ook de teller van de opbrengst: { tellers, meters, naamVan }.
   */
  function zonBlok(info, a, zon = null) {
    if (!lijst(info).length) return `<p class="uitleg">${esc(t('vermogens.geenSensoren'))}</p>`;
    const ids = zonNu(info, a);
    const chips = ids.map((id) => {
      const v = van(info, id);
      const w = v?.w ?? null;
      // Home Assistant kent hem niet meer (een nieuwe naam): dan ook bij één omvormer een kruisje (ronde Energie).
      if (!v) return `<span class="meterchip leeg"><button type="button" data-omvormer-weg="${esc(id)}" aria-label="${esc(t('w.weghalen2', { naam: id }))}">${esc(id)} · ${esc(t('vermogens.weg'))}<span aria-hidden="true">×</span></button></span>`;
      const n = omvNaam(info, v);
      const weg = ids.length > 1 ? `<button type="button" data-omvormer-weg="${esc(id)}" aria-label="${esc(t('w.weghalen2', { naam: n }))}">${esc(n)} · ${esc(watt(w))}<span aria-hidden="true">×</span></button>` : `<span class="meterchip-tekst">${esc(n)} · ${esc(watt(w))}</span>`;
      return `<span class="meterchip${w == null ? ' leeg' : ''}">${weg}</span>`;
    }).join('');
    const som = ids.map((id) => van(info, id)?.w).filter((w) => w != null);
    const mist = ids.length - som.length;
    const samen = ids.length > 1 ? `<p class="mini">${esc(t('vermogens.samen', { w: watt(som.reduce((x, y) => x + y, 0)) }))}${mist ? ` ${esc(t('vermogens.zonderMist', { n: mist }))}` : ''}</p>` : '';
    return `<p class="uitleg">${esc(t(zon ? 'vermogens.zonUitlegApparaat' : 'vermogens.zonUitleg'))}</p>
      ${ids.length ? `<div class="meterchips">${chips}</div>` : ''}
      ${samen}
      ${keuze(info, 'data-omvormer-erbij', ids.length ? t('vermogens.nogEen') : t('w.omvormer'), 'zon', null, t('vermogens.kiesOmvormer'), ids)}
      ${zon && ids.length ? tellerRegel(info, a, zon) : ''}`;
  }

  /** De teller van de opbrengst: de naam, en een keuze als een omvormer er geen heeft. */
  function tellerRegel(info, a, zon) {
    const tellers = zon.tellers;
    const auto = new Set(lijst(info).map((v) => v.teller).filter(Boolean));
    const zonder = zonNu(info, a).map((id) => van(info, id)).filter((v) => v && !v.teller);
    const chips = tellers.map((id) => auto.has(id)
      ? `<span class="meterchip"><span class="meterchip-tekst">${esc(zon.naamVan(id))}</span></span>`
      : `<span class="meterchip"><button type="button" data-teller-weg="${esc(id)}" aria-label="${esc(t('w.weghalen2', { naam: zon.naamVan(id) }))}">${esc(zon.naamVan(id))}<span aria-hidden="true">×</span></button></span>`).join('');
    const vrij = (zon.meters ?? []).filter((m) => m.soort === 'energy' && !tellers.includes(m.id) && !zon.bezet.has(m.id));
    const past = vrij.filter((m) => m.rol === 'zon');
    const rest = vrij.filter((m) => m.rol !== 'zon');
    const opt = (m) => `<option value="${esc(m.id)}">${esc(m.naam)}</option>`;
    const opties = past.length && rest.length ? `<optgroup label="${esc(t('w.pastHierbij'))}">${past.map(opt).join('')}</optgroup><optgroup label="${esc(t('w.andereSensoren'))}">${rest.map(opt).join('')}</optgroup>` : vrij.map(opt).join('');
    const kiezen = (zonder.length || !tellers.length) && vrij.length
      ? `<label class="veldnaam">${esc(t('vermogens.tellerKies'))}<select class="invoer" data-teller-erbij><option value="" selected>${esc(t('vermogens.tellerLeeg'))}</option>${opties}</select></label>`
      : '';
    const noot = zonder.length && !tellers.length ? `<p class="mini">${esc(t('vermogens.geenTeller', { naam: omvNaam(info, zonder[0]) }))}</p>` : '';
    return `<div class="veldnaam" data-teller>${esc(t('vermogens.tellerKop'))}${tellers.length ? `<div class="meterchips">${chips}</div>` : ''}</div>${noot}${kiezen}`;
  }

  /** Een keuze in een lijst; zet hem in de antwoorden en zegt of er iets te bewaren is. */
  function verander(el, info, a) {
    if (el.dataset.netmeter) {
      const net = netNu(info, a);
      if (el.dataset.netmeter === 'afname') {
        if (!el.value) return false;
        a.netmeter = { afname: el.value, terug: net?.terug && net.terug !== el.value ? net.terug : null };
      } else {
        a.netmeter = { afname: net.afname, terug: el.value || null };
      }
      return true;
    }
    if (el.hasAttribute('data-omvormer-erbij')) {
      if (!el.value) return false;
      // Een omvormer die Home Assistant niet meer kent, maakt plaats voor de nieuwe.
      a.omvormers = [...zonNu(info, a).filter((id) => id !== el.value && van(info, id)), el.value];
      return true;
    }
    if (el.dataset.faseMeter) {
      a.faseKeuze = { ...(a.faseKeuze ?? {}), [el.dataset.faseMeter]: el.value || null };
      return true;
    }
    return false;
  }

  /**
   * Per fase de meter (bij de ouders van Ricardo: drie fasen,
   * maar er was maar één meter te kiezen). Een stroommeter in A, of anders het
   * vermogen op die fase in W; dan rekent SunArc de stroom uit. Staat een fase op
   * W, dan zegt de hint hoe het preciezer kan.
   */
  function faseBlok(info, a, fasen) {
    const meters = info?.faseMeters ?? [];
    if (fasen !== 3 && fasen !== 1) return '';
    const waarde = (m) => (m.waarde == null ? t('vermogens.niets') : m.eenheid === 'A' ? `${m.waarde.toLocaleString(window.taal.locale, { maximumFractionDigits: 1 })} A` : watt(m.waarde));
    const rijen = (fasen === 3 ? [1, 2, 3] : [1]).map((n) => {
      const id = `L${n}`;
      const nu = a.faseKeuze?.[id] ?? info?.faseMeter?.[id]?.id ?? '';
      const opties = meters.filter((m) => m.fase === n).map((m) => `<option value="${esc(m.id)}" ${m.id === nu ? 'selected' : ''}>${esc(`${m.naam} · ${waarde(m)}`)}</option>`).join('');
      return `<label class="veldnaam">${esc(t('vermogens.fase', { n }))}<select class="invoer" data-fase-meter="${id}"><option value="" ${nu ? '' : 'selected'}>${esc(t('vermogens.geenFaseMeter'))}</option>${opties}</select></label>`;
    }).join('');
    const opWatt = (fasen === 3 ? [1, 2, 3] : [1]).some((n) => {
      const id = a.faseKeuze?.[`L${n}`] ?? info?.faseMeter?.[`L${n}`]?.id;
      return meters.find((m) => m.id === id)?.eenheid === 'W';
    });
    const hint = !meters.length ? t('vermogens.faseGeen') : opWatt ? t('vermogens.faseWatt') : '';
    return `<p class="uitleg">${esc(t('vermogens.faseUitleg'))}</p>${rijen}${hint ? `<p class="mini" data-fase-hint>${esc(hint)}</p>` : ''}`;
  }

  /** Een omvormer weghalen; de laatste blijft. */
  function klik(el, info, a) {
    const id = el.closest('[data-omvormer-weg]')?.dataset.omvormerWeg;
    if (!id) return false;
    const rest = zonNu(info, a).filter((x) => x !== id);
    if (!rest.length && van(info, id)) return false;
    a.omvormers = rest;
    return true;
  }

  return { netBlok, zonBlok, faseBlok, verander, klik, netNu, zonNu, tellersBij, omvNaam };
})();
