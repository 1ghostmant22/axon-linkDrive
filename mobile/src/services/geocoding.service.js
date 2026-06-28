const NOMINATIM_URL = 'https://nominatim.openstreetmap.org';
const NIAMEY_BOUNDS = '1.9,13.3,2.3,13.7'; // viewbox=lon1,lat1,lon2,lat2

export async function searchAddress(query) {
  if (!query || query.length < 3) return [];
  try {
    const url = `${NOMINATIM_URL}/search?q=${encodeURIComponent(query + ', Niamey, Niger')}&format=json&limit=5&viewbox=${NIAMEY_BOUNDS}&bounded=1&addressdetails=1`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'AxonLinkDrive/1.0' },
    });
    const data = await res.json();
    return data.map(item => ({
      id: item.place_id,
      label: item.display_name.split(',').slice(0, 3).join(','),
      fullAddress: item.display_name,
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
    }));
  } catch (err) {
    console.error('[Geocoding] search error:', err.message);
    return [];
  }
}

export async function reverseGeocode(lat, lng) {
  try {
    const url = `${NOMINATIM_URL}/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'AxonLinkDrive/1.0' },
    });
    const data = await res.json();
    const parts = [
      data.address?.road,
      data.address?.neighbourhood || data.address?.suburb,
      data.address?.city || data.address?.town,
    ].filter(Boolean);
    return {
      label: parts.join(', ') || data.display_name?.split(',').slice(0, 2).join(',') || 'Position actuelle',
      fullAddress: data.display_name || '',
      lat,
      lng,
    };
  } catch (err) {
    console.error('[Geocoding] reverse error:', err.message);
    return { label: 'Position actuelle', fullAddress: '', lat, lng };
  }
}
