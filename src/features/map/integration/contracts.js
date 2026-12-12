// CONTRACTELE DE INTEGRARE ale hărții (spec. 2.0 §17–19).
//
// Harta NU implementează AI, profil, program, notificări, postări sau Daily Recap —
// acestea sunt ale coechipierilor. Aici e forma datelor pe care harta le PRIMEȘTE
// și le OFERĂ. Mock-urile din mockProviders.js respectă exact aceste forme, deci
// înlocuirea cu servicii reale nu cere schimbări în UI sau în motorul hărții.
//
// Convenții: timpul "t" = minute de la 18:00 (ziua de festival); pozițiile sunt în
// coordonatele hărții (constants.js). Fiecare semnal dinamic are actualitate
// (ageMin / updatedAt) și, unde e cazul, încredere (0..1).

/**
 * AI → hartă: activitate detectată (Live Pulse).
 * @typedef {Object} LiveActivity
 * @property {string} id
 * @property {string|null} poiId        locația asociată, dacă există
 * @property {number} x
 * @property {number} y
 * @property {string} type              ex. "Petrecere spontană"
 * @property {string} genre             gen muzical PROBABIL (nu o certitudine)
 * @property {number} genreConfidence   0..1
 * @property {number} popularity        0..1 (estimare)
 * @property {number} participants      estimare
 * @property {number} atmosphere        1..5, raportată de vizitatori
 * @property {'up'|'down'|'stable'} trend
 * @property {number} confidence        0..1, încrederea globală a detecției
 * @property {number} posts             postări/story-uri eligibile asociate (deschise prin modulul Feed)
 * @property {number} lastSignalMin     minute de la ultimul semnal
 * @property {'live'|'stale'|'expired'} status
 */

/**
 * Profil / program → hartă.
 * @typedef {Object} UserProfile
 * @property {string[]} favoriteGenres
 * @property {string[]} favoriteArtists
 * @property {string[]} mustSee           artiști pe care nu vrea să îi rateze
 * @property {'front'|'center'|'back'|'side'} stagePreference
 * @property {string[]} access            permisiuni de acces, ex. ['VIP']
 * @property {boolean} historyConsent     acord pentru istoricul de deplasare
 *
 * @typedef {Object} ScheduleSlot
 * @property {string} stageId   id-ul POI al scenei
 * @property {string} artist
 * @property {string} genre
 * @property {number} start     minute de la 18:00
 * @property {number} end
 * @property {number} popularity 0..1 — pentru estimarea mulțimii
 */

/**
 * Social / backend ↔ hartă.
 * @typedef {Object} FriendPosition
 * @property {string} id
 * @property {number} x
 * @property {number} y
 * @property {number} timestamp  ms
 * @property {number} accuracyM  precizia localizării, în metri
 * @property {boolean} sharing   partajare activă și autorizată
 *
 * @typedef {Object} MeetSessionSync
 * @property {string} sessionId
 * @property {string[]} participants
 * @property {{x:number,y:number,label:string,version:number,fixed:boolean}} destination
 * @property {'inviting'|'active'|'near'|'met'|'cancelled'} state
 */

/**
 * Transport → hartă.
 * @typedef {Object} TransportFeed
 * @property {Array<{line:string, stopId:string, eta:number, delay:number, occupancy:number|null, position?:{x:number,y:number}}>} buses
 * @property {Array<{id:string, dir:'dep'|'arr', to?:string, from?:string, at:number, delay:number, occupancy:number|null}>} trains
 * @property {number} updatedAt
 */

/**
 * Hartă → restul aplicației: eveniment pentru notificări (vezi mapEvents.js).
 * @typedef {Object} MapEvent
 * @property {string} type       una din MAP_EVENT_TYPES
 * @property {string} title
 * @property {string} body
 * @property {string} deepLink   ex. "nibiruheatmap://map?poi=bar-promenada"
 * @property {number} t
 * @property {Object} payload
 */

/**
 * Hartă → Daily Recap (doar cu acord, privat, poate fi șters).
 * @typedef {Object} DayHistory
 * @property {Array<[number, number]>} path
 * @property {number} distanceM
 * @property {Array<{zoneId:string, name:string, minutes:number}>} zones
 * @property {Array<{poiId:string, name:string, from:number, to:number}>} visits
 * @property {Array<{activityId:string, type:string, minutes:number}>} activities
 * @property {Array<{withId:string, at:number}>} meetings   doar întâlniri CONFIRMATE
 */

export const CONTRACT_VERSION = '2.0.0';
