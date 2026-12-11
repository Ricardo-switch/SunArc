# Het wekwoord dat de dienst zelf hoort

Sinds besluit 208 hoort de dienst "Hé huis" zelf, met een gevoeligheid per
scherm. Daarvoor zijn drie ONNX-bestanden nodig, die de dienst met zijn eigen
kleine rekenaar leest (`src/web/onnx.ts`, zonder bibliotheek).

- `he_huis.onnx` staat hier en gaat mee in het image van de NAS en in de add-on
  (`/app/wekwoord`): hetzelfde wekwoord als `addon/wekwoord/he_huis.tflite`, uit
  dezelfde training van 17 oktober 2026 (besluit 150), zonder opname van een
  bewoner.
- `melspectrogram.onnx` en `embedding_model.onnx` zijn de twee voorstappen van
  [openWakeWord](https://github.com/dscripka/openWakeWord) (David Scripka). Het
  tweede is het spraakmodel van Google (`speech_embedding`) waar openWakeWord op
  traint. openWakeWord geeft zijn meegeleverde modellen uit onder
  [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), niet
  commercieel; SunArc zelf staat onder AGPL-3.0. Daarom gaan ze sinds besluit
  398 niet meer mee: de dienst haalt ze bij de eerste start op van de uitgave
  0.5.1 van openWakeWord, met een vaste vingerafdruk
  (`src/web/wekwoord-voorstappen.ts`), in de map `wekwoord` van de logmap. De
  tests doen hetzelfde in deze map; git en Docker laten ze hier liggen.

Toetsen op opnames: `npx tsx tools/wekwoord-toets.ts wekwoord <positief> <negatief>`.
