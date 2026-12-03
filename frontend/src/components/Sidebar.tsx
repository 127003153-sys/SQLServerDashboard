"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Box,
  List,
  ListItemButton,
  ListItemText,
  Typography,
} from "@mui/material";

export default function Sidebar() {
  const pathname = usePathname();

  const items = [
    {
      name: "Home",
      href: "/",
    },
    {
      name: "DriveSpace",
      href: "/storage",
    }
  ];

  return (
    <Box
      sx={{
        width: 250,
        borderRight: "1px solid #ddd",
        height: "100vh",
        p: 2,
      }}
    >
      <Typography
        variant="h6"
        sx={{ mb: 2 }}
      >
        SQL SERVER DASHBOARD
      </Typography>

      <List>
        {items.map((item) => (
          <ListItemButton
            key={item.href}
            component={Link}
            href={item.href}
            selected={pathname === item.href}
          >
            <ListItemText primary={item.name} />
          </ListItemButton>
        ))}
      </List>
    </Box>
  );
}