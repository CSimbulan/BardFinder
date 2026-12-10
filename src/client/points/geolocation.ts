// The player's location, asked for only when they tap to check in or to place a busker pin. For a
// check-in it goes to the server once and is never stored; a busker pin is shown on the map where
// it was placed until it expires (see the privacy policy).

export type Fix = { latitude: number; longitude: number; accuracy: number };

/** What to tell the player when there's no location, by what they were doing. */
const NO_LOCATION = {
  checkIn: {
    unsupported: "This browser can't share your location. Scan the venue's QR code instead.",
    denied: "Location is turned off for BardFinder. Allow it in your browser to check in here.",
  },
  busker: {
    unsupported: "This browser can't share your location, so it can't place a busker pin.",
    denied:
      "Location is turned off for BardFinder. Allow it in your browser to place a busker pin.",
  },
};

/** A fresh location fix, or an error whose message the page can show as it is. */
export function currentFix(purpose: keyof typeof NO_LOCATION = "checkIn"): Promise<Fix> {
  const text = NO_LOCATION[purpose];
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error(text.unsupported));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({
          latitude: p.coords.latitude,
          longitude: p.coords.longitude,
          accuracy: p.coords.accuracy,
        }),
      (err) =>
        reject(
          new Error(
            err.code === err.PERMISSION_DENIED
              ? text.denied
              : "Couldn't find your location. Try again in a moment.",
          ),
        ),
      // maximumAge 0: someone who walks closer and taps again must be checked from where they are now.
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  });
}
