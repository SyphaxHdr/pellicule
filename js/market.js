/* Pellicule — marché simulé : ventes, enchères, ordres d'achat, échanges par code */
(function (B) {
  'use strict';
  var S = B.State, Cat = B.Cat;
  var M = B.Market = {};
  var FEE = 0.05;
  var REGEN = 3 * 3600 * 1000;
  var NPC = ['Projectionniste', 'Cinéphage', 'LaNuitAmericaine', 'Plan_Sequence', 'Travelling', 'ClapDeFin', 'Rosebud', 'Pelliculeuse', 'Ouvreuse_75', 'Cinemascope',
    'GrosPlan', 'Fondu_Enchaine', 'Contrechamp', 'Hors_Champ', 'Le_Figurant', 'Cascadeur', 'Scripte', 'Machino', 'ChefOp', 'PerchMan', 'Doublure', 'Mise_En_Scene',
    'Cinemathequaire', 'Pellicule35', 'Super8', 'VHS_Forever', 'DVD_Bonus', 'Generique', 'Avant-premiere', 'Strapontin', 'Bande_Annonce', 'Cinephile_du_13'];
  function uid() { return Math.random().toString(36).slice(2, 10); }
  function rint(a, b) { return Math.round(a + Math.random() * (b - a)); }
  function mk() { return S.data.market; }

  // médiane du jour (petite variation quotidienne déterministe)
  M.median = function (c) {
    var r = B.rng(c.id + B.today())();
    return Math.max(1, Math.round(c.price * (0.9 + r * 0.2)));
  };

  // historique (simulé, déterministe) des 30 derniers jours, pour la courbe de cote
  M.history = function (c) {
    var out = [], base = c.price;
    for (var i = 29; i >= 0; i--) {
      var day = new Date(Date.now() - i * 864e5);
      var r = B.rng(c.id + B.today(day))();
      out.push(Math.max(1, Math.round(base * (0.88 + r * 0.24))));
    }
    return out;
  };

  function randomCard(weights) {
    var x = Math.random(), r = 0, acc = 0;
    for (; r < 6; r++) { acc += weights[r]; if (x < acc) break; }
    r = Math.min(r, 5);
    var pool = Cat.boosterById.mix.byR[r];
    if (!pool.length) pool = Cat.cards;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  var LIST_W = [0.30, 0.27, 0.22, 0.13, 0.06, 0.02];
  var AUC_W = [0, 0, 0.25, 0.4, 0.25, 0.1];

  function regen(force) {
    var m = mk(), now = Date.now();
    m.listings = m.listings.filter(function (l) { return l.exp > now && Cat.byId[l.card]; });
    m.auctions = m.auctions.filter(function (a) { return Cat.byId[a.card] && (a.end > now || a.lead === 'me'); });
    if (force || now - m.gen > REGEN || m.listings.length < 20) {
      while (m.listings.length < 48) {
        var c = randomCard(LIST_W), med = M.median(c);
        m.listings.push({ uid: uid(), card: c.id, price: Math.max(1, Math.round(med * (0.75 + Math.random() * 0.65))), seller: B.pick(NPC), t: now, exp: now + rint(4, 30) * 3600 * 1000 });
      }
      m.gen = now;
    }
    while (m.auctions.filter(function (a) { return a.end > now; }).length < 10) {
      var ac = randomCard(AUC_W), am = M.median(ac);
      var dur = rint(20, 360) * 60 * 1000;
      m.auctions.push({ uid: uid(), card: ac.id, start: Math.max(1, Math.round(am * 0.4)), cap: Math.round(am * (0.7 + Math.random() * 0.65)),
        t0: now - Math.random() * dur * 0.5, end: now + dur, lead: 'npc', bid: 0, mine: 0, seller: B.pick(NPC), bids: rint(0, 4) });
    }
  }

  M.currentBid = function (a) {
    if (a.lead === 'me') return a.mine;
    var prog = B.clamp((Date.now() - a.t0) / (a.end - a.t0), 0, 1);
    var v = Math.round(a.start + (a.cap - a.start) * Math.pow(prog, 2.2));
    return Math.max(a.bid || 0, v);
  };
  M.step = function (a) { return Math.max(1, Math.round(M.currentBid(a) * 0.05)); };

  function log(text) {
    var m = mk(); m.history.unshift({ t: Date.now(), text: text }); m.history = m.history.slice(0, 80);
  }

  // résolution de tout ce qui a expiré
  M.tick = function (quiet) {
    if (!Cat.ready || !S.data) return;
    var m = mk(), now = Date.now(), changed = false;
    regen(false);
    // mes ventes / enchères
    m.mine = m.mine.filter(function (x) {
      var c = Cat.byId[x.card];
      if (x.type === 'sale') {
        if (x.sellAt && now >= x.sellAt) {
          var gain = Math.max(1, Math.round(x.price * (1 - FEE)));
          S.data.popcorn += gain; S.data.counters.sold++; changed = true;
          log('Vendu : ' + (c ? c.name : x.card) + ' à ' + B.pick(NPC) + ' pour ' + x.price + ' 🍿 (+' + gain + ' après commission)');
          if (!quiet) B.toast('Vendu ! ' + B.esc(c ? c.name : '') + ' · +' + gain + ' 🍿', 'good');
          B.emit('sold', x);
          return false;
        }
        if (now >= x.exp) {
          S.addCard(x.card, 1); changed = true;
          log('Annonce expirée : ' + (c ? c.name : x.card) + ' revient dans ta collection');
          return false;
        }
        return true;
      }
      if (x.type === 'auction' && now >= x.end) {
        changed = true;
        if (x.final) {
          var g = Math.max(1, Math.round(x.final * (1 - FEE)));
          S.data.popcorn += g; S.data.counters.sold++;
          log('Enchère terminée : ' + (c ? c.name : x.card) + ' adjugée ' + x.final + ' 🍿 (+' + g + ')');
          if (!quiet) B.toast('Adjugé ! ' + B.esc(c ? c.name : '') + ' · +' + g + ' 🍿', 'good');
          B.emit('sold', x);
        } else {
          S.addCard(x.card, 1);
          log('Enchère sans acheteur : ' + (c ? c.name : x.card) + ' revient dans ta collection');
        }
        return false;
      }
      return true;
    });
    // enchères PNJ terminées où je mène
    m.auctions = m.auctions.filter(function (a) {
      if (a.end > now) return true;
      if (a.lead === 'me') {
        var c = Cat.byId[a.card];
        S.addCard(a.card, 1); changed = true;
        log('Enchère gagnée : ' + (c ? c.name : a.card) + ' pour ' + a.mine + ' 🍿');
        if (!quiet) B.toast('Enchère gagnée : ' + B.esc(c ? c.name : ''), 'good');
        B.emit('auctionWon', a);
      }
      return false;
    });
    // ordres d'achat
    m.orders = m.orders.filter(function (o) {
      if (o.fillAt && now >= o.fillAt) {
        var c = Cat.byId[o.card];
        var paid = Math.min(o.max, Math.max(1, Math.round(M.median(c) * (0.85 + Math.random() * 0.15))));
        S.data.popcorn += o.max - paid;
        S.addCard(o.card, 1); changed = true;
        log('Ordre exécuté : ' + c.name + ' acheté ' + paid + ' 🍿');
        if (!quiet) B.toast('Ordre d’achat exécuté : ' + B.esc(c.name), 'good');
        return false;
      }
      return true;
    });
    if (changed) { S.save(); B.emit('wallet'); }
  };

  // ---------------------------------------------------------------- actions
  M.buy = function (l) {
    var m = mk(), i = m.listings.indexOf(l);
    if (i < 0) return false;
    if (!S.spend(l.price)) { B.toast('Pas assez de pop-corn', 'bad'); return false; }
    m.listings.splice(i, 1);
    var c = Cat.byId[l.card];
    S.addCard(l.card, 1);
    log('Acheté : ' + c.name + ' à ' + l.seller + ' pour ' + l.price + ' 🍿');
    S.save(); B.emit('bought', l);
    B.toast('Acheté : ' + B.esc(c.name), 'good');
    return true;
  };

  M.bid = function (a, amount) {
    var cur = M.currentBid(a), min = cur + M.step(a);
    if (a.lead === 'me') { B.toast('Tu mènes déjà cette enchère', ''); return; }
    if (amount < min) { B.toast('Enchère minimum : ' + min + ' 🍿', 'bad'); return; }
    if (!S.spend(amount)) { B.toast('Pas assez de pop-corn', 'bad'); return; }
    S.data.counters.bids++; B.emit('bid', a);
    a.bids++;
    if (amount <= a.cap) {
      // surenchère immédiate d'un PNJ
      S.data.popcorn += amount; B.emit('wallet');
      a.bid = Math.min(a.cap, amount + Math.max(1, Math.round(amount * 0.05)));
      a.bids++;
      B.toast('Surenchère de ' + B.esc(B.pick(NPC)) + ' : ' + a.bid + ' 🍿 !', 'bad');
    } else {
      a.lead = 'me'; a.mine = amount;
      // les dernières minutes, un PNJ ne lâche jamais au-dessus de son plafond
      B.toast('Tu mènes l’enchère avec ' + amount + ' 🍿', 'good');
    }
    S.save();
  };

  function saleETA(ratio) {
    var r = Math.random();
    if (ratio <= 0.8) return rint(2, 20) * 60e3;
    if (ratio <= 1.0) return rint(10, 90) * 60e3;
    if (ratio <= 1.3) return r < 0.7 ? rint(60, 720) * 60e3 : null;
    if (ratio <= 1.8) return r < 0.25 ? rint(360, 2160) * 60e3 : null;
    return r < 0.03 ? rint(600, 2800) * 60e3 : null;
  }

  M.listSale = function (c, price) {
    if (!S.removeCard(c.id, 1)) return false;
    var now = Date.now(), eta = saleETA(price / M.median(c));
    mk().mine.push({ uid: uid(), type: 'sale', card: c.id, price: price, t: now, sellAt: eta ? now + eta : null, exp: now + 48 * 3600e3 });
    log('Mis en vente : ' + c.name + ' à ' + price + ' 🍿');
    S.save(); B.emit('listed', c);
    return true;
  };
  M.listAuction = function (c, start, hours) {
    if (!S.removeCard(c.id, 1)) return false;
    var med = M.median(c), now = Date.now();
    var final = start <= med * 1.5 ? Math.max(start, Math.round(med * (0.75 + Math.random() * 0.55))) : (Math.random() < 0.1 ? start : 0);
    mk().mine.push({ uid: uid(), type: 'auction', card: c.id, start: start, final: final, t: now, end: now + hours * 3600e3 });
    log('Mis aux enchères : ' + c.name + ' (départ ' + start + ' 🍿)');
    S.save(); B.emit('listed', c);
    return true;
  };
  M.cancel = function (x) {
    var m = mk(), i = m.mine.indexOf(x);
    if (i < 0) return;
    if (x.type === 'auction') { B.toast('Une enchère lancée ne peut pas être annulée', 'bad'); return; }
    m.mine.splice(i, 1);
    S.addCard(x.card, 1); S.save();
    B.toast('Annonce retirée');
  };
  M.order = function (c, max) {
    if (!S.spend(max)) { B.toast('Pas assez de pop-corn', 'bad'); return false; }
    var med = M.median(c), ratio = max / med, now = Date.now(), fill = null;
    if (ratio >= 0.9) fill = now + rint(5, 360 / Math.max(1, ratio)) * 60e3;
    else if (ratio >= 0.7 && Math.random() < 0.4) fill = now + rint(120, 1440) * 60e3;
    else if (Math.random() < 0.05) fill = now + rint(600, 2880) * 60e3;
    mk().orders.push({ uid: uid(), card: c.id, max: max, t: now, fillAt: fill });
    log('Ordre d’achat : ' + c.name + ' jusqu’à ' + max + ' 🍿');
    S.save();
    return true;
  };
  M.cancelOrder = function (o) {
    var m = mk(), i = m.orders.indexOf(o);
    if (i < 0) return;
    m.orders.splice(i, 1); S.data.popcorn += o.max; S.save(); B.emit('wallet');
  };

  // ---------------------------------------------------------------- échanges par code
  var SALT = 'pellicule-trade-v1';
  function b64(s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); }
  M.makeCode = function (ids, popcorn) {
    var d = S.data;
    popcorn = Math.max(0, Math.floor(popcorn || 0));
    var counts = {};
    ids.forEach(function (id) { counts[id] = (counts[id] || 0) + 1; });
    for (var id in counts) if (S.count(id) < counts[id]) throw new Error('Tu n’as pas assez d’exemplaires de ' + Cat.byId[id].name);
    if (popcorn > d.popcorn) throw new Error('Pas assez de pop-corn');
    ids.forEach(function (id) { S.removeCard(id, 1); });
    d.popcorn -= popcorn;
    var payload = JSON.stringify({ c: ids, p: popcorn, f: d.pseudo || 'Anonyme', n: uid() + uid(), t: Date.now() });
    var code = 'PEL1.' + b64(payload) + '.' + B.hash(payload + SALT).toString(36);
    log('Code d’échange créé (' + ids.length + ' carte' + (ids.length > 1 ? 's' : '') + (popcorn ? ', ' + popcorn + ' 🍿' : '') + ')');
    d.counters.trades++; B.emit('trade');
    S.save(); B.emit('wallet');
    return code;
  };
  M.redeem = function (code) {
    var parts = String(code).trim().split('.');
    if (parts.length !== 3 || parts[0] !== 'PEL1') throw new Error('Code invalide');
    var payload = unb64(parts[1]);
    if (B.hash(payload + SALT).toString(36) !== parts[2]) throw new Error('Code abîmé ou modifié');
    var data = JSON.parse(payload);
    var m = mk();
    if (m.redeemed[data.n]) throw new Error('Ce code a déjà été utilisé ici');
    var unknown = data.c.filter(function (id) { return !Cat.byId[id]; });
    m.redeemed[data.n] = Date.now();
    data.c.forEach(function (id) { if (Cat.byId[id]) S.addCard(id, 1); });
    S.data.popcorn += data.p || 0;
    S.data.counters.trades++; B.emit('trade');
    log('Échange reçu de ' + data.f + ' : ' + data.c.length + ' carte(s)' + (data.p ? ', ' + data.p + ' 🍿' : ''));
    S.save(); B.emit('wallet');
    return { from: data.f, cards: data.c.filter(function (id) { return Cat.byId[id]; }), popcorn: data.p || 0, unknown: unknown.length };
  };

  // ---------------------------------------------------------------- dialogues réutilisés par les fiches
  M.sellDialog = function (c) {
    var med = M.median(c);
    var m = B.modal('<h3 class="h2">Vendre ' + B.esc(c.name) + '</h3><p class="mut">Médiane du jour : <b>' + med + ' 🍿</b>. Commission du marché : 5 %. Tu possèdes ×' + S.count(c.id) + '.</p>' +
      '<div class="tabs"><button class="on" data-m="sale">Vente directe</button><button data-m="auc">Enchère</button></div>' +
      '<div id="sform"></div>');
    var mode = 'sale';
    function form() {
      var f = B.$('#sform', m.el);
      if (mode === 'sale') {
        f.innerHTML = '<div class="row"><label>Prix <input type="number" id="pr" min="1" value="' + med + '" style="width:120px"> 🍿</label></div><p class="small muted" id="eta"></p><div class="row end"><button class="btn" id="go">Mettre en vente</button></div>';
        var pr = B.$('#pr', f), eta = B.$('#eta', f);
        var upd = function () {
          var r = (+pr.value || 1) / med;
          eta.textContent = r <= 0.8 ? 'Prix cassé : vendue en quelques minutes.' : r <= 1 ? 'Bon prix : vendue en moins de 2 h en général.' : r <= 1.3 ? 'Un peu cher : quelques heures, si ça part.' : r <= 1.8 ? 'Cher : peu de chances (48 h max).' : 'Hors de prix : quasiment aucune chance.';
        };
        pr.oninput = upd; upd();
        B.$('#go', f).onclick = function () { var p = Math.max(1, Math.round(+pr.value)); if (M.listSale(c, p)) { m.close(); B.toast('En vente pour ' + p + ' 🍿'); B.route(); } };
      } else {
        f.innerHTML = '<div class="row"><label>Prix de départ <input type="number" id="st" min="1" value="' + Math.max(1, Math.round(med * 0.5)) + '" style="width:110px"> 🍿</label>' +
          '<label>Durée <select id="du"><option value="1">1 h</option><option value="6" selected>6 h</option><option value="24">24 h</option></select></label></div>' +
          '<p class="small muted">Les enchérisseurs paient en général autour de la médiane. Une enchère lancée ne s’annule pas.</p><div class="row end"><button class="btn" id="go">Lancer l’enchère</button></div>';
        B.$('#go', f).onclick = function () { if (M.listAuction(c, Math.max(1, +B.$('#st', f).value), +B.$('#du', f).value)) { m.close(); B.toast('Enchère lancée'); B.route(); } };
      }
    }
    B.$$('.tabs button', m.el).forEach(function (b) { b.onclick = function () { mode = b.dataset.m === 'auc' ? 'auc' : 'sale'; B.$$('.tabs button', m.el).forEach(function (x) { x.classList.toggle('on', x === b); }); form(); }; });
    form();
  };
  M.orderDialog = function (c) {
    var med = M.median(c);
    var m = B.modal('<h3 class="h2">Ordre d’achat</h3><p class="mut">' + B.esc(c.name) + ' · médiane <b>' + med + ' 🍿</b>. Le montant est bloqué jusqu’à l’exécution ; tu paies au prix du vendeur et la différence t’est rendue.</p>' +
      '<div class="row"><label>Prix max <input type="number" id="mx" min="1" value="' + med + '" style="width:120px"> 🍿</label><button class="btn" id="go">Placer l’ordre</button></div>');
    B.$('#go', m.el).onclick = function () { if (M.order(c, Math.max(1, Math.round(+B.$('#mx', m.el).value)))) { m.close(); B.toast('Ordre placé'); } };
  };

  M.endingSoon = function (n) {
    M.tick(true);
    return mk().auctions.filter(function (a) { return a.end > Date.now(); }).sort(function (a, b) { return a.end - b.end; }).slice(0, n);
  };
  M.auctionCard = function (a) {
    var c = Cat.byId[a.card]; if (!c) return '';
    var med = M.median(c), cur = M.currentBid(a), diff = Math.round((cur / med - 1) * 100);
    return '<div class="listing" data-auc="' + a.uid + '">' + B.cardHTML(c, { link: true }) +
      '<div class="meta"><span class="kind">Enchère · ' + a.bids + '</span><span class="tm">' + B.duration(a.end - Date.now()) + '</span></div>' +
      '<div class="row between"><span class="price">' + B.fmt(cur) + ' <span style="font-size:15px">🍿</span></span><button class="btn sm" data-bid="' + a.uid + '"' + (a.lead === 'me' ? ' disabled' : '') + '>Enchérir</button></div>' +
      '<div class="foot"><span>' + (a.lead === 'me' ? '<b style="color:var(--ok)">Tu mènes</b>' : B.esc(a.seller)) + '</span><span>' + (diff > 0 ? '+' : '') + diff + ' % méd.</span></div></div>';
  };
  M.bindAuctionCards = function (root) {
    B.$$('[data-bid]', root).forEach(function (btn) {
      btn.onclick = function () {
        var a = mk().auctions.filter(function (x) { return x.uid === btn.dataset.bid; })[0];
        if (!a) return;
        var c = Cat.byId[a.card], min = M.currentBid(a) + M.step(a);
        var m = B.modal('<h3 class="h2">Enchérir</h3><p class="mut">' + B.esc(c.name) + ' · médiane ' + M.median(c) + ' 🍿 · enchère actuelle ' + M.currentBid(a) + ' 🍿</p>' +
          '<div class="row"><input type="number" id="am" min="' + min + '" value="' + min + '" style="width:130px"> 🍿 <button class="btn" id="go">Enchérir</button></div><p class="small muted">Ta mise est bloquée tant que tu mènes, et rendue si quelqu’un surenchérit.</p>');
        B.$('#go', m.el).onclick = function () { M.bid(a, Math.round(+B.$('#am', m.el).value)); m.close(); B.route(); };
      };
    });
  };

  // ---------------------------------------------------------------- vue
  var mstate = { tab: 'acheter', q: '', r: -1, sort: 'price' };
  B.views.market = function (el, params) {
    el.dataset.title = 'Marché';
    if (params[0]) mstate.tab = params[0];
    M.tick();
    var tabs = [['acheter', 'Acheter'], ['vendre', 'Vendre'], ['encheres', 'Enchères'], ['echanges', 'Échanges'], ['activite', 'Mon activité']];
    el.innerHTML = '<div class="page-head"><div><div class="kicker">HÔTEL DES VENTES · MARCHÉ</div><h1 class="h1">Le marché</h1></div></div>' +
      '<p class="mut" style="margin:-8px 0 18px;max-width:760px">Les vendeurs et enchérisseurs sont simulés : leurs annonces changent toutes les 3 heures et ils achètent tes cartes si le prix est juste. Les échanges par code, eux, se font avec de vrais amis.</p>' +
      '<div class="tabs">' + tabs.map(function (t) { return '<button data-t="' + t[0] + '" class="' + (t[0] === mstate.tab ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div><div id="mb"></div>' +
      '<a class="fab" href="#/marche/echanges">💬 Comptoir</a>';
    B.onLeave(function () { var f = document.querySelector('.fab'); if (f) f.remove(); });
    B.$$('.tabs button', el).forEach(function (b) { b.onclick = function () { location.hash = '#/marche/' + b.dataset.t; }; });
    var box = B.$('#mb', el);
    ({ acheter: buyTab, vendre: sellTab, encheres: aucTab, echanges: tradeTab, activite: actTab }[mstate.tab] || buyTab)(box);
  };

  function filters(box, onChange, extra) {
    box.innerHTML = '<div class="toolbar"><label class="search"><input type="search" id="mq" placeholder="Rechercher une carte…" value="' + B.esc(mstate.q) + '"></label>' +
      B.rdots(mstate.r) + (extra || '') + '</div><div id="mlist"></div>';
    var q = B.$('#mq', box); q.oninput = function () { mstate.q = q.value; onChange(); };
    B.$$('.rdots [data-r]', box).forEach(function (b) { b.onclick = function () { mstate.r = +b.dataset.r; B.$$('.rdots [data-r]', box).forEach(function (x) { x.classList.toggle('on', x === b); }); onChange(); }; });
  }
  function match(c) {
    if (mstate.r >= 0 && c.rarity !== mstate.r) return false;
    var q = B.norm(mstate.q); return !q || c.search.indexOf(q) >= 0;
  }

  function buyTab(box) {
    filters(box, list, '<select id="msort"><option value="price">Prix croissant</option><option value="rarity">Rareté</option><option value="deal">Bonnes affaires</option><option value="new">Récentes</option></select>');
    var so = B.$('#msort', box); so.value = mstate.sort; so.onchange = function () { mstate.sort = so.value; list(); };
    function list() {
      var ls = mk().listings.filter(function (l) { var c = Cat.byId[l.card]; return c && match(c); });
      ls.sort(function (a, b) {
        var ca = Cat.byId[a.card], cb = Cat.byId[b.card];
        if (mstate.sort === 'rarity') return cb.rarity - ca.rarity || a.price - b.price;
        if (mstate.sort === 'deal') return a.price / M.median(ca) - b.price / M.median(cb);
        if (mstate.sort === 'new') return b.t - a.t;
        return a.price - b.price;
      });
      var l = B.$('#mlist', box);
      l.innerHTML = '<div class="count-line">' + B.fmt(ls.length) + ' annonces</div>' + (ls.length ? '<div class="market-grid">' + ls.map(function (x) {
        var c = Cat.byId[x.card], med = M.median(c), diff = Math.round((x.price / med - 1) * 100);
        return '<div class="listing">' + B.cardHTML(c, { link: true }) +
          '<div class="meta"><span class="kind">Prix fixe</span><span class="tm">' + B.duration(x.exp - Date.now()) + '</span></div>' +
          '<div class="row between"><span class="price">' + B.fmt(x.price) + ' <span style="font-size:15px">🍿</span></span><button class="btn sm" data-buy="' + x.uid + '">Acheter</button></div>' +
          '<div class="foot"><span>' + B.esc(x.seller) + '</span><span class="' + (diff < 0 ? 'good' : '') + '">' + (diff > 0 ? '+' : '') + diff + ' % méd.</span></div>' +
          (S.owned(c.id) ? '' : '<div class="sm" style="color:var(--gold);font-weight:700">Te manque</div>') + '</div>';
      }).join('') + '</div>' : '<div class="empty">Aucune annonce ne correspond.</div>');
      B.$$('[data-buy]', l).forEach(function (b) {
        b.onclick = function () {
          var x = mk().listings.filter(function (y) { return y.uid === b.dataset.buy; })[0];
          if (x && M.buy(x)) list();
        };
      });
    }
    list();
  }

  function sellTab(box) {
    filters(box, list);
    function list() {
      var d = S.data;
      var mine = Object.keys(d.cards).map(function (id) { return Cat.byId[id]; }).filter(function (c) { return c && match(c); });
      mine.sort(function (a, b) { return (d.cards[b.id] > 1) - (d.cards[a.id] > 1) || b.rarity - a.rarity || a.num - b.num; });
      var l = B.$('#mlist', box);
      l.innerHTML = mine.length ? '<p class="small muted">Tes cartes, doublons d’abord. Clique sur « Vendre » pour fixer un prix ou lancer une enchère.</p><div class="market-grid">' + mine.slice(0, 120).map(function (c) {
        return '<div class="listing">' + B.cardHTML(c, { count: d.cards[c.id], link: true, small: true }) +
          '<div class="row between"><span class="small muted">méd. ' + M.median(c) + ' 🍿</span><span class="small">×' + d.cards[c.id] + '</span></div>' +
          '<button class="btn sm" data-sell="' + c.id + '">Vendre</button></div>';
      }).join('') + '</div>' : '<div class="empty">Rien à vendre pour l’instant.</div>';
      B.$$('[data-sell]', l).forEach(function (b) { b.onclick = function () { M.sellDialog(Cat.byId[b.dataset.sell]); }; });
    }
    list();
  }

  function aucTab(box) {
    var as = mk().auctions.filter(function (a) { return a.end > Date.now(); }).sort(function (a, b) { return a.end - b.end; });
    box.innerHTML = '<p class="mut">Les enchères montent au fil du temps. Mise au-dessus de ce que les autres sont prêts à payer pour l’emporter.</p><div class="market-grid">' + as.map(M.auctionCard).join('') + '</div>';
    M.bindAuctionCards(box);
    B.every(1000, function () {
      B.$$('[data-auc]', box).forEach(function (n) {
        var a = mk().auctions.filter(function (x) { return x.uid === n.dataset.auc; })[0];
        if (!a) return;
        var t = B.$('.tm', n), p = B.$('.price', n);
        if (t) t.textContent = B.duration(a.end - Date.now());
        if (p) p.innerHTML = B.fmt(M.currentBid(a)) + ' <span style="font-size:15px">🍿</span>';
      });
    });
  }

  function tradeTab(box) {
    var basket = [];
    box.innerHTML = '<div class="grid2"><div class="panel"><h3 class="h3">Recevoir</h3><p class="small muted">Colle le code qu’un ami t’a envoyé.</p><textarea id="rc" placeholder="PEL1.…"></textarea><div class="row end" style="margin-top:8px"><button class="btn" id="rgo">Recevoir</button></div></div>' +
      '<div class="panel"><h3 class="h3">Envoyer</h3><p class="small muted">Choisis des cartes (et du pop-corn) : elles quittent ta collection et un code est généré. Envoie-le à ton ami par message.</p>' +
      '<input type="search" class="search" id="tq" placeholder="Chercher dans ma collection…" style="width:100%"><div id="tres" style="max-height:180px;overflow:auto;margin:8px 0"></div>' +
      '<div id="tbasket" class="small"></div><div class="row" style="margin-top:8px"><label>Pop-corn <input type="number" id="tp" min="0" value="0" style="width:100px"></label><button class="btn" id="tgo">Créer le code</button></div><textarea id="tout" class="hidden" readonly></textarea></div></div>' +
      '<p class="small muted">Les échanges se font sur la confiance : un code ne marche qu’une fois par sauvegarde.</p>';
    B.$('#rgo', box).onclick = function () {
      try {
        var r = M.redeem(B.$('#rc', box).value);
        B.toast('Reçu de ' + B.esc(r.from) + ' : ' + r.cards.length + ' carte(s)' + (r.popcorn ? ' et ' + r.popcorn + ' 🍿' : ''), 'good');
        B.$('#rc', box).value = '';
      } catch (e) { B.toast(B.esc(e.message), 'bad'); }
    };
    var tq = B.$('#tq', box);
    function results() {
      var q = B.norm(tq.value);
      var mine = Object.keys(S.data.cards).map(function (id) { return Cat.byId[id]; }).filter(function (c) { return c && (!q || c.search.indexOf(q) >= 0); }).slice(0, 30);
      B.$('#tres', box).innerHTML = mine.map(function (c) { return '<div class="row between crow" data-add="' + c.id + '" style="display:flex;cursor:pointer"><span>' + B.esc(c.name) + ' <span class="muted small">×' + S.count(c.id) + '</span></span><span class="btn sm ghost">+</span></div>'; }).join('');
      B.$$('[data-add]', box).forEach(function (r) {
        r.onclick = function () {
          var id = r.dataset.add, already = basket.filter(function (x) { return x === id; }).length;
          if (already >= S.count(id)) return B.toast('Tu n’as pas plus d’exemplaires', 'bad');
          if (basket.length >= 20) return B.toast('20 cartes maximum par code', 'bad');
          basket.push(id); bask();
        };
      });
    }
    function bask() {
      B.$('#tbasket', box).innerHTML = basket.length ? 'À envoyer : ' + basket.map(function (id, i) { return '<span class="chip" data-rm="' + i + '">' + B.esc(Cat.byId[id].name) + ' ×</span>'; }).join(' ') : '<span class="mut">Aucune carte choisie.</span>';
      B.$$('[data-rm]', box).forEach(function (c) { c.onclick = function () { basket.splice(+c.dataset.rm, 1); bask(); }; });
    }
    tq.oninput = results; results(); bask();
    B.$('#tgo', box).onclick = function () {
      if (!basket.length && !(+B.$('#tp', box).value)) return B.toast('Choisis au moins une carte ou du pop-corn', 'bad');
      B.confirm('Les cartes choisies vont quitter ta collection. Continuer ?', 'Créer le code').then(function (ok) {
        if (!ok) return;
        try {
          var code = M.makeCode(basket, +B.$('#tp', box).value);
          var out = B.$('#tout', box); out.classList.remove('hidden'); out.value = code; out.select();
          if (navigator.clipboard) navigator.clipboard.writeText(code).catch(function () {});
          B.toast('Code créé et copié', 'good');
          basket = []; bask(); results();
        } catch (e) { B.toast(B.esc(e.message), 'bad'); }
      });
    };
  }

  function actTab(box) {
    var m = mk(), now = Date.now();
    var rows = m.mine.map(function (x) {
      var c = Cat.byId[x.card]; if (!c) return '';
      var st = x.type === 'sale' ? 'Vente · ' + x.price + ' 🍿 · expire dans ' + B.duration(x.exp - now) : 'Enchère · départ ' + x.start + ' 🍿 · fin dans ' + B.duration(x.end - now);
      return '<tr><td>' + B.esc(c.name) + '</td><td>' + st + '</td><td>' + (x.type === 'sale' ? '<button class="btn sm ghost" data-cancel="' + x.uid + '">Retirer</button>' : '') + '</td></tr>';
    }).join('');
    var ords = m.orders.map(function (o) {
      var c = Cat.byId[o.card]; if (!c) return '';
      return '<tr><td>' + B.esc(c.name) + '</td><td>jusqu’à ' + o.max + ' 🍿 (méd. ' + M.median(c) + ')</td><td><button class="btn sm ghost" data-co="' + o.uid + '">Annuler</button></td></tr>';
    }).join('');
    var leads = m.auctions.filter(function (a) { return a.lead === 'me'; }).map(function (a) {
      var c = Cat.byId[a.card]; return c ? '<tr><td>' + B.esc(c.name) + '</td><td>Tu mènes avec ' + a.mine + ' 🍿 · fin ' + B.duration(a.end - now) + '</td><td></td></tr>' : '';
    }).join('');
    box.innerHTML = '<div class="panel"><h3 class="h3">Mes annonces & enchères</h3>' + (rows || leads ? '<table class="table">' + rows + leads + '</table>' : '<p class="mut">Rien en cours.</p>') + '</div>' +
      '<div class="panel" style="margin-top:14px"><h3 class="h3">Mes ordres d’achat</h3>' + (ords ? '<table class="table">' + ords + '</table>' : '<p class="mut">Aucun ordre. Place-en un depuis la fiche d’une carte.</p>') + '</div>' +
      '<div class="panel" style="margin-top:14px"><h3 class="h3">Historique</h3>' + (m.history.length ? m.history.slice(0, 40).map(function (h) { return '<div class="small"><span class="dim">' + B.ago(h.t) + '</span> · ' + B.esc(h.text) + '</div>'; }).join('') : '<p class="mut">Pas encore d’historique.</p>') + '</div>';
    B.$$('[data-cancel]', box).forEach(function (b) { b.onclick = function () { M.cancel(m.mine.filter(function (x) { return x.uid === b.dataset.cancel; })[0]); B.route(); }; });
    B.$$('[data-co]', box).forEach(function (b) { b.onclick = function () { M.cancelOrder(m.orders.filter(function (x) { return x.uid === b.dataset.co; })[0]); B.route(); }; });
  }
})(window.Pellicule = window.Pellicule || {});
