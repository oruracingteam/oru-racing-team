
import 'flag-icons/css/flag-icons.min.css'

const countryCodes = {
  honduras: 'hn',
  mexico: 'mx',
  méxico: 'mx',
  guatemala: 'gt',
  'el salvador': 'sv',
  nicaragua: 'ni',
  'costa rica': 'cr',
  panama: 'pa',
  panamá: 'pa',
  'estados unidos': 'us',
  'united states': 'us',
  usa: 'us',
  colombia: 'co',
  venezuela: 've',
  argentina: 'ar',
  uruguay: 'uy',
  brasil: 'br',
  brazil: 'br',
  chile: 'cl',
  peru: 'pe',
  perú: 'pe',
  españa: 'es',
  spain: 'es',
  alemania: 'de',
  germany: 'de',
  japon: 'jp',
  japón: 'jp',
  japan: 'jp',
  belgica: 'be',
  bélgica: 'be',
  austria: 'at',
  italia: 'it',
  canada: 'ca',
  canadá: 'ca',
  'emiratos arabes': 'ae',
  'emiratos árabes': 'ae',
  'united arab emirates': 'ae'
}

const countryCodeAliases = {
  HND: 'hn',
  HON: 'hn',
  MEX: 'mx',
  GTM: 'gt',
  GUA: 'gt',
  SLV: 'sv',
  NIC: 'ni',
  CRI: 'cr',
  PAN: 'pa',
  USA: 'us',
  ARG: 'ar',
  URY: 'uy',
  BRA: 'br',
  CHL: 'cl',
  PER: 'pe',
  ESP: 'es',
  DEU: 'de',
  JPN: 'jp',
  BEL: 'be',
  AUT: 'at',
  ITA: 'it',
  CAN: 'ca',
  UAE: 'ae'
}

export function getCountryCode(country) {
  if (!country) return null

  const normalized = country.trim().toLowerCase()
  const uppercase = country.trim().toUpperCase()

  return countryCodes[normalized] || countryCodeAliases[uppercase] || (
    /^[a-z]{2}$/i.test(country.trim())
      ? country.trim().toLowerCase()
      : null
  )
}

function CountryFlag({ country, size = 18 }) {
  const code = getCountryCode(country)

  if (!code) return null

  return (
    <span
      className={`fi fi-${code} country-flag`}
      role="img"
      aria-label={country}
      title={country}
      style={{
        fontSize: size,
        display: 'inline-block',
        width: `${size * 1.35}px`,
        height: `${size}px`,
        flexShrink: 0,
        borderRadius: '2px',
        overflow: 'hidden'
      }}
    />
  )
}

export default CountryFlag
