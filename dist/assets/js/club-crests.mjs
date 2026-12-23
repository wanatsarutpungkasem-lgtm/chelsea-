// Editorial sports-media kit color tags for 2026/27 Premier League clubs (no third-party club logos).
// [slug, code, accentA, accentB, kit, thai, name, ...variants]
const clubRows = [
  ['bournemouth', 'BOU', '#b51924', '#16181f', { primary: '#c81e2b', secondary: '#141821', ink: '#ffffff', border: '#9e1520' }, 'บอร์นมัธ', 'AFC Bournemouth', 'Bournemouth'],
  ['arsenal', 'ARS', '#c8102e', '#6d0b1a', { primary: '#c8102e', secondary: '#f3f5f8', ink: '#ffffff', border: '#a30d25' }, 'อาร์เซนอล', 'Arsenal'],
  ['aston-villa', 'AVL', '#670e36', '#2c1330', { primary: '#670e36', secondary: '#95bfe5', ink: '#ffffff', border: '#500b2a' }, 'แอสตัน วิลลา', 'Aston Villa'],
  ['brentford', 'BRE', '#c81c24', '#521015', { primary: '#cf1f2a', secondary: '#f3f5f8', ink: '#ffffff', border: '#a81822' }, 'เบรนท์ฟอร์ด', 'Brentford'],
  ['brighton', 'BHA', '#0057b8', '#082c5c', { primary: '#0057b8', secondary: '#f4f7fc', ink: '#ffffff', border: '#00428c' }, 'ไบรท์ตัน', 'Brighton & Hove Albion', 'Brighton and Hove Albion', 'Brighton', 'Brighton Hove Albion'],
  ['chelsea', 'CHE', '#034694', '#022757', { primary: '#034694', secondary: '#c9a227', ink: '#ffffff', border: '#023370' }, 'เชลซี', 'Chelsea', 'Chelsea FC'],
  ['coventry', 'COV', '#2b89cc', '#0d3359', { primary: '#54a9e6', secondary: '#0d2d5e', ink: '#0a1f3d', border: '#388ac4' }, 'โคเวนทรี ซิตี้', 'Coventry City', 'Coventry'],
  ['crystal-palace', 'CRY', '#1b458f', '#9c1b30', { primary: '#1b458f', secondary: '#c4122e', ink: '#ffffff', border: '#143670' }, 'คริสตัล พาเลซ', 'Crystal Palace', 'C Palace'],
  ['everton', 'EVE', '#003399', '#051e52', { primary: '#003399', secondary: '#f3f6fb', ink: '#ffffff', border: '#002570' }, 'เอฟเวอร์ตัน', 'Everton'],
  ['fulham', 'FUL', '#1e2430', '#0c1017', { primary: '#ffffff', secondary: '#141923', ink: '#141923', border: '#c5beac' }, 'ฟูแล่ม', 'Fulham'],
  ['hull', 'HUL', '#d9820b', '#2b1b06', { primary: '#f09a1a', secondary: '#15181e', ink: '#15181e', border: '#c77c0e' }, 'ฮัลล์ ซิตี้', 'Hull City', 'Hull'],
  ['ipswich', 'IPS', '#1b4eb8', '#0a2257', { primary: '#1852c9', secondary: '#f3f6fb', ink: '#ffffff', border: '#123e99' }, 'อิปสวิช ทาวน์', 'Ipswich Town', 'Ipswich'],
  ['leeds', 'LEE', '#1d428a', '#0e2554', { primary: '#ffffff', secondary: '#1d428a', ink: '#1d428a', border: '#c5beac' }, 'ลีดส์ ยูไนเต็ด', 'Leeds United', 'Leeds'],
  ['liverpool', 'LIV', '#c8102e', '#610918', { primary: '#c8102e', secondary: '#d8b45c', ink: '#ffffff', border: '#9e0c24' }, 'ลิเวอร์พูล', 'Liverpool', 'Liverpool FC'],
  ['man-city', 'MCI', '#3c8cd4', '#163d6b', { primary: '#6cabdd', secondary: '#1c2c5b', ink: '#0e2242', border: '#4e8ec2' }, 'แมนฯ ซิตี้', 'Manchester City', 'Man City', 'Manchester C', 'Man. City'],
  ['man-united', 'MUN', '#c81a22', '#470c10', { primary: '#da291c', secondary: '#1a1d24', ink: '#ffffff', border: '#ad1f15' }, 'แมนฯ ยูไนเต็ด', 'Manchester United', 'Man United', 'Man Utd', 'Manchester Utd', 'Man. United'],
  ['newcastle', 'NEW', '#1d2430', '#0c1017', { primary: '#171c24', secondary: '#f2f5fa', ink: '#ffffff', border: '#171c24' }, 'นิวคาสเซิล', 'Newcastle United', 'Newcastle'],
  ['nottingham-forest', 'NFO', '#c81d2a', '#590d14', { primary: '#dd0000', secondary: '#f4f7fc', ink: '#ffffff', border: '#b30000' }, 'น็อตติงแฮม ฟอเรสต์', 'Nottingham Forest', "Nott'm Forest", 'Nottm Forest', 'Nottingham'],
  ['sunderland', 'SUN', '#c41e2a', '#4d0d13', { primary: '#eb172b', secondary: '#181c24', ink: '#ffffff', border: '#bd1222' }, 'ซันเดอร์แลนด์', 'Sunderland'],
  ['tottenham', 'TOT', '#132257', '#0a1436', { primary: '#ffffff', secondary: '#132257', ink: '#132257', border: '#c5beac' }, 'ท็อตแนม ฮอตสเปอร์', 'Tottenham Hotspur', 'Tottenham', 'Spurs']
];

function norm(s) {
  return String(s ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').replace(/fc$/, '');
}

const clubs = new Map();
export const premieredClubs = Object.freeze(clubRows.map(([slug, code, accentA, accentB, kit, thai, name, ...variants]) => {
  const value = Object.freeze({ slug, code, accentA, accentB, kit: Object.freeze(kit), thai, name });
  for (const variant of [name, thai, ...variants]) {
    const key = norm(variant);
    if (key) clubs.set(key, value);
  }
  return value;
}));

export function crestFor(team) {
  if (team?.id === 49) return clubs.get('chelsea');
  const key = norm(team?.name ?? team);
  return key ? (clubs.get(key) ?? null) : null;
}

export function initials(team) {
  const label = String(team?.name ?? team ?? '').trim();
  return label.split(/\s+/).map(w => w[0]).filter(Boolean).slice(0, 3).join('').toUpperCase() || '–';
}

export function crestElement(club, cssClass) {
  const slug = club?.slug || 'club';
  const code = club?.code || initials(club?.name);
  const kit = club?.kit || {
    primary: club?.accentA || '#034694',
    secondary: club?.accentB || '#c9a227',
    ink: '#ffffff',
    border: '#023370'
  };

  const chip = document.createElement('span');
  chip.className = `${cssClass ? cssClass + ' ' : ''}ohm-club-chip`;
  chip.setAttribute('aria-hidden', 'true');
  chip.dataset.club = slug;
  if (slug === 'chelsea') chip.dataset.favorite = 'true';
  chip.style.setProperty('--kit-bg', kit.primary);
  chip.style.setProperty('--kit-trim', kit.secondary);
  chip.style.setProperty('--kit-ink', kit.ink);
  chip.style.setProperty('--kit-border', kit.border);
  chip.textContent = code;
  return chip;
}
