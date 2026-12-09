// The player's location for a check-in, asked for only when they tap to check in. It goes to the
// server once, for that check-in, and is never stored (see the privacy policy).

export type Fix = { latitude: number; longitude: number; accuracy: number };

/** A fresh location fix, or an error whose message the page can show as it is. */
export function currentFix(): Promise<Fix> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(
        new Error("This browser can't share your location. Scan the venue's QR code instead."),
      );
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
              ? "Location is turned off for BardFinder. Allow it in your browser to check in here."
              : "Couldn't find your location. Try again in a moment.",
          ),
        ),
      // maximumAge 0: someone who walks closer and taps again must be checked from where they are now.
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  });
}
