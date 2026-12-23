/* Daumenprobe: Städte, Küstenpunkte und Monatsmittel. Teil der Seite, wird vor app.js geladen. */
(function () {
  'use strict';
  const X = window.DPX = window.DPX || {};
  const CITIES = [
    { id: 'hannover', tz: 'Europe/Berlin', code: 'HAJ', lat: 52.37, lon: 9.73, de: 'Hannover', en: 'Hanover', eu: true },
    { id: 'berlin', tz: 'Europe/Berlin', code: 'BER', lat: 52.52, lon: 13.41, de: 'Berlin', en: 'Berlin', eu: true },
    { id: 'muenchen', tz: 'Europe/Berlin', code: 'MUC', lat: 48.14, lon: 11.58, de: 'München', en: 'Munich', eu: true },
    { id: 'hamburg', tz: 'Europe/Berlin', code: 'HAM', lat: 53.55, lon: 9.99, de: 'Hamburg', en: 'Hamburg', eu: true },
    { id: 'tokio', tz: 'Asia/Tokyo', code: 'TYO', lat: 35.68, lon: 139.69, de: 'Tokio', en: 'Tokyo', eu: false },
    { id: 'sydney', tz: 'Australia/Sydney', code: 'SYD', lat: -33.87, lon: 151.21, de: 'Sydney', en: 'Sydney', eu: false },
    { id: 'newyork', tz: 'America/New_York', code: 'NYC', lat: 40.71, lon: -74.01, de: 'New York', en: 'New York', eu: false },
    { id: 'kapstadt', tz: 'Africa/Johannesburg', code: 'CPT', lat: -33.92, lon: 18.42, de: 'Kapstadt', en: 'Cape Town', eu: false },
    { id: 'london', tz: 'Europe/London', code: 'LON', lat: 51.51, lon: -0.13, de: 'London', en: 'London', eu: true },
    { id: 'paris', tz: 'Europe/Paris', code: 'PAR', lat: 48.86, lon: 2.35, de: 'Paris', en: 'Paris', eu: true },
    { id: 'rom', tz: 'Europe/Rome', code: 'ROM', lat: 41.90, lon: 12.50, de: 'Rom', en: 'Rome', eu: true },
    { id: 'madrid', tz: 'Europe/Madrid', code: 'MAD', lat: 40.42, lon: -3.70, de: 'Madrid', en: 'Madrid', eu: true },
    { id: 'reykjavik', tz: 'Atlantic/Reykjavik', code: 'REK', lat: 64.15, lon: -21.94, de: 'Reykjavik', en: 'Reykjavik', eu: false },
    { id: 'kairo', tz: 'Africa/Cairo', code: 'CAI', lat: 30.04, lon: 31.24, de: 'Kairo', en: 'Cairo', eu: false },
    { id: 'dubai', tz: 'Asia/Dubai', code: 'DXB', lat: 25.20, lon: 55.27, de: 'Dubai', en: 'Dubai', eu: false },
    { id: 'mumbai', tz: 'Asia/Kolkata', code: 'BOM', lat: 19.08, lon: 72.88, de: 'Mumbai', en: 'Mumbai', eu: false },
    { id: 'singapur', tz: 'Asia/Singapore', code: 'SIN', lat: 1.35, lon: 103.82, de: 'Singapur', en: 'Singapore', eu: false },
    { id: 'peking', tz: 'Asia/Shanghai', code: 'PEK', lat: 39.90, lon: 116.41, de: 'Peking', en: 'Beijing', eu: false },
    { id: 'rio', tz: 'America/Sao_Paulo', code: 'RIO', lat: -22.91, lon: -43.17, de: 'Rio de Janeiro', en: 'Rio de Janeiro', eu: false },
    { id: 'losangeles', tz: 'America/Los_Angeles', code: 'LAX', lat: 34.05, lon: -118.24, de: 'Los Angeles', en: 'Los Angeles', eu: false }
  ];

  /* Küstenpunkte für die Meeresmessung (Open-Meteo Marine rechnet nur auf dem Wasser); Punkte kurz vor der Küste */
  const SEA = { sydney: [-33.95, 151.40], rio: [-23.10, -43.20], kapstadt: [-34.20, 18.35], reykjavik: [64.25, -22.20], losangeles: [33.90, -118.60], tokio: [34.90, 139.90], mumbai: [19.00, 72.70], singapur: [1.20, 103.85], newyork: [40.50, -73.90], dubai: [25.30, 55.00] };

  const NORMS = {
    hannover: [1.5, 2, 5, 9, 13.5, 16.5, 18.5, 18, 14.5, 10, 5.5, 2.5],
    berlin: [0.5, 1.5, 5, 10, 14.5, 17.5, 19.5, 19, 14.5, 9.5, 5, 1.5],
    muenchen: [-0.5, 0.5, 5, 9, 13.5, 17, 19, 18.5, 14, 9.5, 4, 0.5],
    hamburg: [1.5, 2, 4.5, 9, 13, 16.5, 18.5, 18, 14.5, 10, 5.5, 2.5],
    tokio: [5, 6, 9.5, 14.5, 19, 22, 26, 27, 23.5, 18.5, 13, 7.5],
    sydney: [23, 23, 21.5, 19, 15.5, 13, 12, 13.5, 16, 18.5, 20, 22],
    newyork: [0, 1.5, 5.5, 11.5, 17, 22, 25, 24.5, 20.5, 14.5, 9, 3],
    kapstadt: [21, 21.5, 20, 17, 14.5, 12.5, 12, 12.5, 14, 16, 18, 20],
    london: [5.5, 5.7, 7.6, 10, 13.3, 16.4, 18.7, 18.4, 15.7, 12.1, 8.3, 5.8],
    paris: [5, 5.7, 8.8, 11.5, 15, 18.4, 20.5, 20.3, 16.8, 12.9, 8.1, 5.5],
    rom: [8.5, 9.2, 11.8, 14.5, 18.7, 22.8, 25.9, 26, 22.4, 18.1, 13.2, 9.6],
    madrid: [6.3, 8, 11.2, 13, 17, 22.5, 26.1, 25.7, 21.3, 15.6, 10, 6.6],
    reykjavik: [0, 0.4, 1.5, 3.6, 7.2, 9.9, 11.8, 11.2, 8.4, 5, 1.7, 0.2],
    kairo: [14.6, 15.6, 18.4, 22.6, 26.5, 28.9, 29.8, 29.6, 27.4, 24.1, 19.7, 15.8],
    dubai: [19.1, 20.1, 22.6, 26.2, 30.6, 32.7, 34.7, 35, 32, 28.7, 24.6, 21],
    mumbai: [24.9, 25.5, 27.7, 29.6, 30.4, 29.4, 28.3, 27.9, 27.9, 28.6, 27.4, 25.8],
    singapur: [26.6, 27.2, 27.7, 28, 28.2, 28, 27.7, 27.7, 27.5, 27.4, 26.8, 26.2],
    peking: [-2.9, 0.3, 7, 14.5, 20.8, 25, 26.8, 25.4, 20.6, 13.2, 4.8, -1.2],
    rio: [26.5, 26.8, 26, 24.5, 22.7, 21.6, 21.3, 21.9, 22.2, 23.2, 24.2, 25.5],
    losangeles: [14.2, 14.8, 15.8, 17.1, 18.8, 20.7, 23.3, 23.9, 23, 20.2, 16.7, 13.8]
  };

  /* Landflächen als Punktraster für die Weltkarte: 33 Zeilen von 76° Nord bis 52° Süd, 90 Spalten ab 178° West, alle 4 Grad ein Punkt, vier Punkte je Hexziffer.
     Quelle: Natural Earth 1:50 Mio. (gemeinfrei), einmal berechnet. */
  const LAND = ['00010183ff0000000f80800', '0003edc1fe000022fff8800', '8fffff38f8007e7effffffc', '0ffffe18e081dfffffffffc', '0e3ff8200001dffffffff40', '000ffe3c0010bffffffe0c0', '0007fffe000bffffffff800', '0003fff9000fffffffff000', '0003fff0000f71bffffe800', '0003ffc000183fbffff8000', '0001ffc0000f07ffffe1000', '0000ff80001fa3ffffe0000', '00007880003fffbfffe0000', '00003800007ffde3ffc0000', '00001a00007ffde1cf00000', '00000200007ffec18700000', '00000110007fff008100000', '0000007c003fff800000000', '0000003f0001ff800640000', '0000007f8001ff0002c0000', '0000007fe000fe000001800', '0000007ff000fe000000c00', '0000003ff000fe000002000', '0000003fe000fe80000e800', '0000001fe000fc80001fc00', '0000001f80007c80007fe00', '0000001f80007800003fe00', '0000001f00003000003be00', '0000001e000000000000e00', '00000018000000000000008', '00000018000000000000010', '00000030000000000000000', '00000010000000000000000'];

  X.LAND = LAND; X.CITIES = CITIES; X.SEA = SEA; X.NORMS = NORMS;
})();
