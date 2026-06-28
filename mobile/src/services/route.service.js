const OSRM_BASE = 'https://router.project-osrm.org/route/v1/driving';

export async function getRoute(startLat, startLng, endLat, endLng) {
  try {
    const url = `${OSRM_BASE}/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson&steps=false`;
    const res = await fetch(url);
    const data = await res.json();

    if (data.code !== 'Ok' || !data.routes?.length) {
      console.log('[OSRM] Pas de route trouvée');
      return null;
    }

    const route = data.routes[0];
    const coordinates = route.geometry.coordinates.map(([lng, lat]) => ({
      latitude: lat,
      longitude: lng,
    }));

    return {
      coordinates,
      distanceKm: Math.round((route.distance / 1000) * 10) / 10,
      durationMin: Math.round(route.duration / 60),
    };
  } catch (err) {
    console.error('[OSRM] Erreur:', err.message);
    return null;
  }
}
