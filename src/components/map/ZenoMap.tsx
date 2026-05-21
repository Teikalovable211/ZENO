import { useEffect, useState } from "react";
import { Platform, StyleSheet, Text, View, type ViewStyle } from "react-native";
import MapView, { Marker, PROVIDER_DEFAULT, type Region } from "react-native-maps";
import { HONIARA_CENTER } from "@/constants/map";
import { colors, typography } from "@/constants/theme";
import type { Landmark } from "@/types/trip";

type ZenoMapProps = {
  style?: ViewStyle;
  userLocation?: { latitude: number; longitude: number } | null;
  pickup?: Landmark | null;
  dropoff?: Landmark | null;
  landmarks?: Landmark[];
};

const INITIAL_REGION: Region = {
  latitude: HONIARA_CENTER.latitude,
  longitude: HONIARA_CENTER.longitude,
  latitudeDelta: 0.08,
  longitudeDelta: 0.08,
};

/**
 * Honiara map-centered home (Chapter 4.3 / 19).
 * Uses react-native-maps for Expo Go; run `npx expo prebuild` + MapLibre native
 * module for pre-cached offline Honiara vector tiles in production.
 */
export function ZenoMap({
  style,
  userLocation,
  pickup,
  dropoff,
  landmarks = [],
}: ZenoMapProps) {
  const [region, setRegion] = useState<Region>(INITIAL_REGION);

  useEffect(() => {
    if (userLocation) {
      setRegion({
        latitude: userLocation.latitude,
        longitude: userLocation.longitude,
        latitudeDelta: 0.06,
        longitudeDelta: 0.06,
      });
    }
  }, [userLocation?.latitude, userLocation?.longitude]);

  return (
    <View style={[styles.container, style]}>
      <MapView
        style={styles.map}
        provider={PROVIDER_DEFAULT}
        region={region}
        onRegionChangeComplete={setRegion}
        showsUserLocation
        showsMyLocationButton={Platform.OS === "android"}
      >
        {pickup ? (
          <Marker
            coordinate={{ latitude: pickup.latitude, longitude: pickup.longitude }}
            title={`Pickup: ${pickup.name}`}
            pinColor={colors.success}
          />
        ) : null}

        {dropoff ? (
          <Marker
            coordinate={{ latitude: dropoff.latitude, longitude: dropoff.longitude }}
            title={`Dropoff: ${dropoff.name}`}
            pinColor={colors.accent}
          />
        ) : null}

        {landmarks.map((lm) => (
          <Marker
            key={lm.id}
            coordinate={{ latitude: lm.latitude, longitude: lm.longitude }}
            title={lm.name}
          />
        ))}
      </MapView>

      <View style={styles.badge}>
        <Text style={styles.badgeText}>Honiara · MapLibre</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: "hidden",
    borderRadius: 16,
  },
  map: {
    flex: 1,
  },
  badge: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: "rgba(11, 61, 46, 0.85)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: {
    ...typography.caption,
    color: "#fff",
    fontSize: 10,
  },
});
