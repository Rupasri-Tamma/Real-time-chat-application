/*
# Real-Time Chat Application Schema

## Overview
Creates the full schema for a real-time chat application with user profiles,
chat rooms, direct messages, and a messaging system.

## Tables Created

### 1. profiles
Extends Supabase auth.users with display information.
- id: UUID (references auth.users)
- username: unique display name
- avatar_url: optional profile picture URL
- status: online/offline/away
- last_seen: timestamp for presence tracking

### 2. rooms
Public or private chat channels.
- id: UUID primary key
- name: room display name
- description: optional description
- created_by: UUID of creating user
- is_direct: boolean (true for DM threads)

### 3. room_members
Join table tracking which users belong to which rooms.
- room_id, user_id (composite PK)
- joined_at: timestamp

### 4. messages
All messages (room messages and DMs).
- id: UUID primary key
- room_id: references rooms
- user_id: sender
- content: message text
- file_url, file_name, file_type: optional attachment

## Security
- RLS enabled on all tables
- Policies created AFTER all tables exist to avoid cross-reference issues
- Users see only rooms they're members of and messages in those rooms
*/

-- 1. Create all tables first

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text UNIQUE NOT NULL,
  avatar_url text,
  status text NOT NULL DEFAULT 'offline',
  last_seen timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  is_direct boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS room_members (
  room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  joined_at timestamptz DEFAULT now(),
  PRIMARY KEY (room_id, user_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  content text,
  file_url text,
  file_name text,
  file_type text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 2. Enable RLS on all tables

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE room_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- 3. Profiles policies

DROP POLICY IF EXISTS "select_profiles" ON profiles;
CREATE POLICY "select_profiles" ON profiles FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_own_profile" ON profiles;
CREATE POLICY "insert_own_profile" ON profiles FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "update_own_profile" ON profiles;
CREATE POLICY "update_own_profile" ON profiles FOR UPDATE
  TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "delete_own_profile" ON profiles;
CREATE POLICY "delete_own_profile" ON profiles FOR DELETE
  TO authenticated USING (auth.uid() = id);

-- 4. Rooms policies (references room_members — safe now that it exists)

DROP POLICY IF EXISTS "select_member_rooms" ON rooms;
CREATE POLICY "select_member_rooms" ON rooms FOR SELECT
  TO authenticated USING (
    EXISTS (
      SELECT 1 FROM room_members
      WHERE room_members.room_id = rooms.id
        AND room_members.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "insert_rooms" ON rooms;
CREATE POLICY "insert_rooms" ON rooms FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = created_by);

DROP POLICY IF EXISTS "update_own_rooms" ON rooms;
CREATE POLICY "update_own_rooms" ON rooms FOR UPDATE
  TO authenticated USING (auth.uid() = created_by) WITH CHECK (auth.uid() = created_by);

DROP POLICY IF EXISTS "delete_own_rooms" ON rooms;
CREATE POLICY "delete_own_rooms" ON rooms FOR DELETE
  TO authenticated USING (auth.uid() = created_by);

-- 5. Room members policies

DROP POLICY IF EXISTS "select_room_members" ON room_members;
CREATE POLICY "select_room_members" ON room_members FOR SELECT
  TO authenticated USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM room_members rm2
      WHERE rm2.room_id = room_members.room_id
        AND rm2.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "insert_room_members" ON room_members;
CREATE POLICY "insert_room_members" ON room_members FOR INSERT
  TO authenticated WITH CHECK (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM rooms
      WHERE rooms.id = room_id
        AND rooms.created_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS "update_room_members" ON room_members;
CREATE POLICY "update_room_members" ON room_members FOR UPDATE
  TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "delete_room_members" ON room_members;
CREATE POLICY "delete_room_members" ON room_members FOR DELETE
  TO authenticated USING (user_id = auth.uid());

-- 6. Messages policies

DROP POLICY IF EXISTS "select_messages" ON messages;
CREATE POLICY "select_messages" ON messages FOR SELECT
  TO authenticated USING (
    EXISTS (
      SELECT 1 FROM room_members
      WHERE room_members.room_id = messages.room_id
        AND room_members.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "insert_messages" ON messages;
CREATE POLICY "insert_messages" ON messages FOR INSERT
  TO authenticated WITH CHECK (
    auth.uid() = user_id AND
    EXISTS (
      SELECT 1 FROM room_members
      WHERE room_members.room_id = room_id
        AND room_members.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "update_own_messages" ON messages;
CREATE POLICY "update_own_messages" ON messages FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_messages" ON messages;
CREATE POLICY "delete_own_messages" ON messages FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

-- 7. Indexes

CREATE INDEX IF NOT EXISTS idx_messages_room_id ON messages(room_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_room_members_user_id ON room_members(user_id);
CREATE INDEX IF NOT EXISTS idx_room_members_room_id ON room_members(room_id);
CREATE INDEX IF NOT EXISTS idx_profiles_username ON profiles(username);

-- 8. Enable realtime

ALTER PUBLICATION supabase_realtime ADD TABLE messages;
ALTER PUBLICATION supabase_realtime ADD TABLE profiles;
ALTER PUBLICATION supabase_realtime ADD TABLE room_members;
