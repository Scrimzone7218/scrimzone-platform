-- Allow authenticated players to upload their own deposit payment proof images
-- safely scoped to media/deposit-proofs/<auth.uid()>/*

DROP POLICY IF EXISTS media_player_deposit_proof_insert ON storage.objects;
CREATE POLICY media_player_deposit_proof_insert
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'media'
  AND (storage.foldername(name))[1] = 'deposit-proofs'
  AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
);

DROP POLICY IF EXISTS media_player_deposit_proof_update ON storage.objects;
CREATE POLICY media_player_deposit_proof_update
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'media'
  AND (storage.foldername(name))[1] = 'deposit-proofs'
  AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
)
WITH CHECK (
  bucket_id = 'media'
  AND (storage.foldername(name))[1] = 'deposit-proofs'
  AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
);
