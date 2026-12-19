-- Update the role in public.users table
UPDATE public.users 
SET role = 'admin' 
WHERE email = 'bresleydimpho@gmail.com';

-- Update the raw_user_meta_data in auth.users to include is_admin
UPDATE auth.users 
SET raw_user_meta_data = raw_user_meta_data || '{"is_admin": true}' 
WHERE email = 'bresleydimpho@gmail.com';
