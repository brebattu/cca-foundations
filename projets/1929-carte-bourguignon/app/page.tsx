import Chat from "./components/Chat";

// La page entière est pilotée par le chat : accueil (carte + suggestions)
// tant qu'aucune question n'est posée, puis vue conversation.
export default function Home() {
  return <Chat />;
}
