"use client";

import { useSidebar } from "./ui/sidebar";
import { Button } from "./ui/button";
import { signOut, useSession } from "next-auth/react";
import { LogOut, Menu, User2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

export default function Topbar() {

  const { toggleSidebar } = useSidebar();
  const session = useSession();
  const user = session.data?.user;
  return (
  <div className="flex items-center justify-between px-4 py-3 bg-white border-b border-gray-200 w-full sticky top-0 z-30">
      <Button variant="ghost" onClick={toggleSidebar}>
        <Menu className="h-6 w-6" />
      </Button>
      <div className="flex items-center space-x-4">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button className="p-0 h-8 w-8 rounded-full">
              <User2 className="h-6 w-6" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>
              {user?.name ? user.name : "Guest"}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => window.location.href = "/profile"}>
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => signOut()} className="text-red-600">
              <LogOut className="mr-2 h-4 w-4" /> Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
