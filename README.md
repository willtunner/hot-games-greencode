
 update public.profiles set role = 'admin'
 where id = (select id from auth.users where email = 'greencodebr@gmail.com');

 npx expo start