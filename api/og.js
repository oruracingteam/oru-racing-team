
const SITE_URL = 'https://www.oruracingteam.com'
const DEFAULT_IMAGE = `${SITE_URL}/oru-racing-logo.webp`

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function absoluteImage(path) {
  if (!path) return DEFAULT_IMAGE
  if (/^https?:\/\//i.test(path)) return path

  const base = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  if (!base) return DEFAULT_IMAGE

  const cleanPath = String(path).replace(/^\/+/, '')
  return `${base.replace(/\/+$/, '')}/storage/v1/object/public/oru-assets/${cleanPath.split('/').map(encodeURIComponent).join('/')}`
}

function pageMetadata(pathname) {
  if (pathname === '/palmares') {
    return {
      title: 'Palmarés | ORU Racing Team',
      description: 'Conoce el Salón de la Fama, los campeones y los récords históricos de ORU Racing Team.',
      image: `${SITE_URL}/palmares-og.jpg`
    }
  }

  if (pathname === '/campeonatos') {
    return {
      title: 'Campeonatos | ORU Racing Team',
      description: 'Descubre las temporadas, campeonatos y competiciones de ORU Racing Team.',
      image: DEFAULT_IMAGE
    }
  }

  if (pathname === '/noticias') {
    return {
      title: 'Noticias | ORU Racing Team',
      description: 'Últimas noticias y actualidad de ORU Racing Team y Gran Turismo.',
      image: DEFAULT_IMAGE
    }
  }

  if (pathname.startsWith('/temporadas/')) {
    return {
      title: 'Temporadas | ORU Racing Team',
      description: 'Consulta clasificaciones, equipos, pilotos y calendario de las temporadas ORU.',
      image: DEFAULT_IMAGE
    }
  }

  return {
    title: 'ORU Racing Team | Simracing',
    description: 'Competiciones, campeonatos, pilotos y resultados de ORU Racing Team.',
    image: DEFAULT_IMAGE
  }
}

async function getPilotMetadata(pilotId) {
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY

  if (!supabaseUrl || !anonKey) return null

  const endpoint = new URL('/rest/v1/drivers', supabaseUrl)
  endpoint.searchParams.set('select', 'id,name,country,photo_path')
  endpoint.searchParams.set('id', `eq.${pilotId}`)
  endpoint.searchParams.set('limit', '1')

  const response = await fetch(endpoint, {
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`
    }
  })

  if (!response.ok) return null

  const rows = await response.json()
  const pilot = rows?.[0]
  if (!pilot) return null

  const country = pilot.country ? ` Piloto de ${pilot.country}.` : ''

  return {
    title: `${pilot.name} | Piloto ORU Racing Team`,
    description: `Consulta el perfil, trayectoria y estadísticas de ${pilot.name} en ORU Racing Team.${country}`,
    image: absoluteImage(pilot.photo_path)
  }
}

function renderHtml({ title, description, image, url }) {
  const safeTitle = escapeHtml(title)
  const safeDescription = escapeHtml(description)
  const safeImage = escapeHtml(image)
  const safeUrl = escapeHtml(url)

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle}</title>
<meta name="description" content="${safeDescription}">
<link rel="canonical" href="${safeUrl}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="ORU Racing Team">
<meta property="og:title" content="${safeTitle}">
<meta property="og:description" content="${safeDescription}">
<meta property="og:url" content="${safeUrl}">
<meta property="og:image" content="${safeImage}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${safeTitle}">
<meta name="twitter:description" content="${safeDescription}">
<meta name="twitter:image" content="${safeImage}">
</head>
<body>
<p>${safeTitle}</p>
<script>window.location.replace(${JSON.stringify(safeUrl)});</script>
</body>
</html>`
}

export default async function handler(req, res) {
  try {
    const requestedPath = typeof req.query?.path === 'string' ? req.query.path : '/'
    const pathname = requestedPath.startsWith('/') ? requestedPath : `/${requestedPath}`
    const url = `${SITE_URL}${pathname}`

    let metadata = pageMetadata(pathname)
    const pilotMatch = pathname.match(/^\/pilotos\/([0-9a-f-]{36})\/?$/i)

    if (pilotMatch) {
      const pilotMetadata = await getPilotMetadata(pilotMatch[1])

      metadata = pilotMetadata || {
        title: 'Perfil de piloto | ORU Racing Team',
        description: 'Consulta los perfiles y la trayectoria de los pilotos de ORU Racing Team.',
        image: DEFAULT_IMAGE
      }
    }

    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600')
    res.status(200).send(renderHtml({ ...metadata, url }))
  } catch (error) {
    console.error('Error generando vista previa OG:', error)
    res.status(500).send('No se pudo generar la vista previa.')
  }
}

