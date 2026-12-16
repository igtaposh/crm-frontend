import {
  LayoutDashboard,
  MessagesSquare,
  Map as MapIcon,
  ContactRound,
  MapPin,
  Hotel,
  Bus,
  ScrollText,
  Files,
  Wallet,
  ReceiptText,
  Network,
  Users,
  Settings,
  Handshake,
  UserRoundCog,
  UserKey,
} from "lucide-react";
export const navigation = [
  {
    group: "Workspace",
    items: [
      { path: "dashboard", title: "Dashboard", icon: LayoutDashboard },
      { path: "queries", title: "Queries", icon: MessagesSquare },
      { path: "itineraries", title: "Itineraries", icon: MapIcon },
      { path: "clients", title: "Clients", icon: ContactRound },
    ],
  },
  {
    group: "Travel inventory",
    items: [
      { path: "destinations", title: "Destinations", icon: MapPin },
      { path: "accommodations", title: "Accommodations", icon: Hotel },
      { path: "vendors", title: "Hotel vendors", icon: Handshake },
      { path: "transports", title: "Vehicles", icon: Bus },
      { path: "operators", title: "Transport operators", icon: UserRoundCog },
      { path: "policies", title: "Policies", icon: ScrollText },
      { path: "terms", title: "Terms & conditions", icon: Files },
    ],
  },
  {
    group: "Finance",
    items: [
      { path: "payments", title: "Payments", icon: Wallet },
      { path: "invoices", title: "Invoices", icon: ReceiptText },
    ],
  },
  {
    group: "Administration",
    items: [
      { path: "branches", title: "Branches", icon: Network },
      { path: "users", title: "Users", icon: Users },
      { path: "permissions", title: "Permissions", icon: UserKey },
      { path: "settings", title: "Settings", icon: Settings },
    ],
  },
];
export const pages = navigation.flatMap((group) => group.items);
