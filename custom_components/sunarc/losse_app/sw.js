/*
 * De service worker van de losse app. Hij bewaart niets. Hij is er voor het
 * installeren, en zodat de service worker van Home Assistant deze bladzijde
 * niet uit zijn eigen voorraad geeft.
 */
'use strict';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
