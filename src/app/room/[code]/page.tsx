import { RoomClient } from "@/components/RoomClient";
import { normalizeRoomCode } from "@/lib/roomCode";

export default async function RoomPage({ params }: PageProps<"/room/[code]">) {
  const { code } = await params;
  return <RoomClient code={normalizeRoomCode(code)} />;
}
