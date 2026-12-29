import { Image } from "expo-image";
import React, { useEffect, useState } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

interface RemoteImageAvatarProps {
  uri?: string | null;
  containerStyle: StyleProp<ViewStyle>;
  fallback: React.ReactNode;
}

/**
 * Displays a remote profile photo or shop logo via expo-image and automatically
 * falls back to initials or an icon when no URL is set or image loading fails.
 */
export default function RemoteImageAvatar({
  uri,
  containerStyle,
  fallback,
}: RemoteImageAvatarProps) {
  const [hasError, setHasError] = useState(false);
  const cleanUri = uri ? uri.trim() : "";

  useEffect(() => {
    setHasError(false);
  }, [cleanUri]);

  return (
    <View style={[containerStyle, styles.clip]}>
      {cleanUri && !hasError ? (
        <Image
          source={{ uri: cleanUri }}
          style={styles.fill}
          contentFit="cover"
          transition={150}
          onError={() => setHasError(true)}
        />
      ) : (
        fallback
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: "hidden" },
  fill: { width: "100%", height: "100%" },
});
