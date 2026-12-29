import type { Look } from './Avatar';

/** Meslek avatarları. Adlarda ve çizimlerde iş yeri geçmez: site ve kod herkese açıktır. */
export const jobs: Record<string, Look> = {
  elektrik: {
    name: 'Elektrik elektronik mühendisi', skin: '#EDBE97', hair: '#33211A', top: '#24507F',
    back: 'M28 62 C25 40 36 32 50 32 C64 32 75 40 72 62 Z', front: 'M29 60 L30 49 L70 49 L71 60 L67 55 L33 55 Z',
    // İş yeleği
    wear: <><path d="M20 118 L25 101 L40 95 L50 112 L60 95 L75 101 L80 118 Z" fill="#F58634" /><path d="M31 98 L36 118 M69 98 L64 118" stroke="#E9F56B" stroke-width="4.500" /><path d="M40 95 L50 112 L60 95" fill="none" stroke="#1B3E63" stroke-width="2.500" /></>,
    // Baret
    gear: <><path d="M25 48 C25 28 36 20 50 20 C64 20 75 28 75 48 Z" fill="#FFC62E" /><path d="M44 21 h12 v27 h-12 Z" fill="#FFD866" /><path d="M20 47 q30 -7 60 0 q2 6 -3 6.500 q-27 -5 -54 0 q-5 -.5 -3 -6.500 Z" fill="#F2A41A" /><path d="M52.500 25 L43.500 38 H49 L47 46 L56.500 33 H51 Z" fill="#24507F" /></>,
    prop: <><path d="M77 77 L64 94 H72.500 L69 107 L84 88.500 H75 Z" fill="#FFE14D" stroke="#fff" stroke-width="3" stroke-linejoin="round" paint-order="stroke" /><path d="M77 77 L64 94 H72.500 L69 107 L84 88.500 H75 Z" fill="#FFD21F" stroke="#E89A0C" stroke-width="1.500" stroke-linejoin="round" /></>,
  },
  yazilim: {
    name: 'Yazılım mühendisi', skin: '#F3C7A4', hair: '#5A3A22', top: '#5B54C9',
    back: 'M28 62 C24 40 36 31 50 31 C64 31 76 40 72 62 Z', front: 'M29 58 C26 44 31 33 42 33 C46 27 57 28 60 32 C70 32 74 44 71 58 C69 52 67 49 63 47 C60 50 56 51 52 48 C48 52 43 52 39 49 C34 51 31 53 29 58 Z',
    // Kapüşonlu
    wear: <><path d="M29 100 C32 90 41 88 42 90 Q50 101 58 90 C59 88 68 90 71 100 Q50 116 29 100 Z" fill="#443DA6" /><path d="M43 102 v9 M57 102 v9" stroke="#fff" stroke-width="2" stroke-linecap="round" /></>,
    gear: <><path d="M26 62 C22 33 36 25 50 25 C64 25 78 33 74 62" fill="none" stroke="#2A3142" stroke-width="5" /><path d="M36 28 Q50 21 64 28" fill="none" stroke="#5C6781" stroke-width="2" stroke-linecap="round" /><rect x="20" y="55" width="10" height="19" rx="5" fill="#FF6B5E" /><rect x="70" y="55" width="10" height="19" rx="5" fill="#FF6B5E" /><rect x="27" y="56" width="4" height="17" rx="2" fill="#2A3142" /><rect x="69" y="56" width="4" height="17" rx="2" fill="#2A3142" /></>,
    // Dizüstü bilgisayar
    prop: <><rect x="28" y="95" width="44" height="26" rx="4" fill="#DCE4EC" /><rect x="31" y="98" width="38" height="20" rx="2" fill="#1E2738" /><path d="M42 103 l-5 4.500 l5 4.500 M58 103 l5 4.500 l-5 4.500" fill="none" stroke="#5FE3B0" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" /><path d="M52 102 l-4 11" stroke="#FFC857" stroke-width="2.600" stroke-linecap="round" /></>,
  },
  test: {
    name: 'Yazılım test mühendisi', skin: '#E9B48C', hair: '#1E1A22', top: '#2F8F6E', glasses: true,
    back: 'M28 62 C25 40 36 32 50 32 C64 32 75 40 72 62 Z', front: 'M29 57 C26 38 38 28 54 30 C68 31 75 43 71 57 C69 50 67 47 64 45 C54 47 43 45 37 41 C35 46 31 50 29 57 Z',
    // Gömlek yakalı kazak
    wear: <><path d="M39 91 L50 105 L61 91 L66 96 L56 110 L50 105 L44 110 L34 96 Z" fill="#fff" /><path d="M14 112 H86" stroke="#247558" stroke-width="4" stroke-dasharray="5 4" /></>,
    // Büyüteç ve yakalanan böcek
    prop: <><path d="M66 104 L56 115" stroke="#fff" stroke-width="9" stroke-linecap="round" /><path d="M66 104 L56 115" stroke="#7A4B2A" stroke-width="5.500" stroke-linecap="round" /><circle cx="75" cy="94" r="14.500" fill="#fff" /><circle cx="75" cy="94" r="11.500" fill="#D6F1FA" stroke="#F0A92E" stroke-width="3" /><path d="M69 91 l-3 -2 M69 95 h-3.500 M69.500 99 l-3 2 M81 91 l3 -2 M81 95 h3.500 M80.500 99 l3 2 M73 87 l-2 -2.500 M77 87 l2 -2.500" stroke="#3A1518" stroke-width="1.400" stroke-linecap="round" /><ellipse cx="75" cy="95.500" rx="6" ry="6.800" fill="#E23B3B" /><path d="M69.500 92 a5.700 5 0 0 1 11 0 Z" fill="#3A1518" /><path d="M75 92 v10" stroke="#3A1518" stroke-width="1.200" /><circle cx="72" cy="96" r="1.200" fill="#3A1518" /><circle cx="78" cy="96" r="1.200" fill="#3A1518" /></>,
  },
  avukat: {
    name: 'Avukat', skin: '#F7D3B8', hair: '#5B2E1C', top: '#1C1B22', lashes: true,
    back: 'M24 66 C20 38 36 27 50 27 C64 27 80 38 76 66 C75 76 82 82 78 93 C70 101 58 98 50 96 C42 98 30 101 22 93 C18 82 25 76 24 66 Z',
    front: 'M28 65 C25 43 38 33 52 34 C65 34 74 45 72 65 C70 57 65 51 57 43 C52 52 38 55 28 65 Z',
    // Cübbe: siyah, yakası kırmızı ve yeşil şeritli
    wear: <><path d="M38 92 L50 118 L62 92 L56 90 L50 98 L44 90 Z" fill="#fff" /><path d="M41 90 L31 95 L45 119 H50 Z M59 90 L69 95 L55 119 H50 Z" fill="#B91E32" /><path d="M31 95 L45 119 M69 95 L55 119" stroke="#2F9E62" stroke-width="3" /></>,
    gear: <><circle cx="28.500" cy="75" r="2.200" fill="#FFD25A" /><circle cx="71.500" cy="75" r="2.200" fill="#FFD25A" /></>,
    // Terazi
    prop: <><circle cx="77" cy="96" r="15" fill="#FFF6DE" stroke="#E3A92F" stroke-width="2.500" /><path d="M77 86 V104 M71 105 H83 M68 89 H86" stroke="#B57A12" stroke-width="2.200" stroke-linecap="round" /><path d="M68 89 L64.500 97 H71.500 Z M86 89 L82.500 97 H89.500 Z" fill="none" stroke="#B57A12" stroke-width="1.100" /><path d="M64 97 h8 a4 4 0 0 1 -8 0 Z M82 97 h8 a4 4 0 0 1 -8 0 Z" fill="#E3A92F" /><circle cx="77" cy="85.500" r="2" fill="#E3A92F" /></>,
  },
  ogretmen: {
    name: 'Türkçe öğretmeni', skin: '#F6CDB0', hair: '#A5532A', top: '#F2B8C6', lashes: true,
    back: 'M41 33 a9.500 9 0 1 1 18 0 C71 35 76 46 74 64 C74 74 70 78 66 78 L34 78 C30 78 26 74 26 64 C24 46 29 35 41 33 Z',
    front: 'M29 63 C26 44 37 34 50 34 C63 34 74 44 71 63 C68 52 62 48 54 47 C46 47 34 50 29 63 Z',
    // Hırka ve bebe yaka
    wear: <><path d="M12 118 C14 101 30 96 40 94 L46 118 Z M88 118 C86 101 70 96 60 94 L54 118 Z" fill="#D9607E" /><path d="M50 97 C46 90 38 90 35 97 C38 105 47 105 50 97 Z M50 97 C54 90 62 90 65 97 C62 105 53 105 50 97 Z" fill="#fff" /></>,
    // Topuza takılı kalem
    gear: <><path d="M38 32 L60 25" stroke="#FFC62E" stroke-width="4.500" /><path d="M60 25 L63.500 23.900" stroke="#F3D9B8" stroke-width="4" /><path d="M63.500 23.900 L65.500 23.200" stroke="#33211A" stroke-width="2" stroke-linecap="round" /><path d="M38 32 L35 33" stroke="#E2574C" stroke-width="4.500" stroke-linecap="round" /></>,
    // Kitap
    prop: <><g transform="rotate(8 76 98)"><rect x="61" y="83" width="29" height="32" rx="3" fill="#fff" /><rect x="63" y="85" width="25" height="28" rx="2" fill="#2F6FC9" /><rect x="63" y="85" width="5" height="28" rx="2" fill="#1F4F96" /><path d="M82.500 94 v11 q0 5 -5 5 q-3 0 -4.500 -1.500 M82.500 99 a4.700 4.700 0 1 0 -.1 1.500" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" /><path d="M74.500 89.500 q3.200 2.600 6.400 0" fill="none" stroke="#FFD25A" stroke-width="2" stroke-linecap="round" /></g></>,
  },
  ebe: {
    name: 'Ebe', skin: '#F3C7A4', hair: '#3A231B', top: '#4DBFB8', lashes: true,
    back: 'M27 62 C24 40 36 30 50 30 C64 30 76 40 73 62 C74 74 70 80 66 82 L34 82 C30 80 26 74 27 62 Z',
    front: 'M29 62 C28 54 31 50 36 48 L64 48 C69 50 72 54 71 62 C68 55 63 52 57 52 C48 52 34 53 29 62 Z',
    wear: <><path d="M38 92 L50 108 L62 92 L57 89 L50 97 L43 89 Z" fill="#fff" /><path d="M36 93 C31 104 34 112 40 112" fill="none" stroke="#4A5568" stroke-width="2.600" stroke-linecap="round" /><circle cx="41" cy="112" r="3.200" fill="#C7D2DC" stroke="#4A5568" stroke-width="1.500" /></>,
    // Kalpli bone
    gear: <><path d="M25 51 C22 31 36 19 50 19 C64 19 78 31 75 51 Q50 42 25 51 Z" fill="#FF9DB5" /><path d="M25 51 Q50 42 75 51 L74.500 46 Q50 37 25.500 46 Z" fill="#F47C9B" />{[[38, 32], [54, 26], [65, 37]].map(([x, y]) => <path key={x} transform={`translate(${x} ${y})`} d="M0 4 C-6 0 -3.500 -4 0 -1.500 C3.500 -4 6 0 0 4 Z" fill="#fff" />)}</>,
    // Kundaktaki bebek
    prop: <><path d="M56 101 C56 87 68 80 78 82 C90 84 94 96 88 106 C82 117 66 119 59 112 Q56 108 56 101 Z" fill="#fff" /><path d="M58.500 101 C59 90 69 83 78 84.500 C88 86 91 96 86 104.500 C80 114 67 116 61 110 Q58.500 107 58.500 101 Z" fill="#FFE08A" /><circle cx="76" cy="95" r="8.500" fill="#F9D8BF" /><path d="M75 87.500 q3 -2 3 1.500" fill="none" stroke="#7A4B2A" stroke-width="1.500" stroke-linecap="round" /><path d="M71 95 q1.500 1.600 3 0 M78 95 q1.500 1.600 3 0" fill="none" stroke="#33211A" stroke-width="1.300" stroke-linecap="round" /><path d="M74.500 98.500 q1.500 1.500 3 0" fill="none" stroke="#B8404A" stroke-width="1.300" stroke-linecap="round" /><g fill="#F28C8C" opacity=".6"><circle cx="70.500" cy="98" r="1.600" /><circle cx="81.500" cy="98" r="1.600" /></g><path d="M61 108 Q72 101 85 106" fill="none" stroke="#F2BC4A" stroke-width="2" /></>,
  },
};
