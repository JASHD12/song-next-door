import { useLocalSearchParams } from "expo-router";
import { ArtistSongPage } from "../../../../player/song-page.tsx";

export default function ArtistSong() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ArtistSongPage id={id} />;
}
