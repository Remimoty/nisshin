package fr.nisshin.app;

import android.security.keystore.KeyProperties;
import android.security.keystore.KeyProtection;
import android.util.Base64;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.security.SecureRandom;

import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * Chiffrement de la copie : AES-256-GCM, avec une clé tirée du mot de passe (PBKDF2, 600 000 tours).
 * La clé est confiée au coffre d'Android, d'où même l'app ne peut pas la ressortir. Le mot de passe n'est jamais gardé.
 */
final class Coffre {
    private static final String NAME = "copie";
    private static final int ROUNDS = 600_000;

    private Coffre() {
    }

    static byte[] newSalt() {
        byte[] salt = new byte[16];
        new SecureRandom().nextBytes(salt);
        return salt;
    }

    static byte[] derive(String password, byte[] salt) throws GeneralSecurityException {
        PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt, ROUNDS, 256);
        try {
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        } finally {
            spec.clearPassword();
        }
    }

    private static KeyStore store() throws GeneralSecurityException, IOException {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        return store;
    }

    /** Chiffrer, et relire ce que l'ordinateur a écrit. Une clé d'avant la version 4.17 ne sait que chiffrer : le mot de passe se redemande. */
    static void keep(byte[] key) throws GeneralSecurityException, IOException {
        store().setEntry(NAME, new KeyStore.SecretKeyEntry(new SecretKeySpec(key, "AES")),
                new KeyProtection.Builder(KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
    }

    /** null si ce téléphone n'a pas la clé, par exemple après un changement de téléphone. */
    static SecretKey key() throws GeneralSecurityException, IOException {
        return (SecretKey) store().getKey(NAME, null);
    }

    static void forget() throws GeneralSecurityException, IOException {
        store().deleteEntry(NAME);
    }

    static String close(String journal, SecretKey key, String salt) throws GeneralSecurityException, JSONException {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, key);
        byte[] closed = cipher.doFinal(journal.getBytes(StandardCharsets.UTF_8));
        return new JSONObject().put("nisshin", "chiffre").put("version", 1).put("sel", salt)
                .put("iv", text(cipher.getIV())).put("donnees", text(closed)).toString();
    }

    /** Le fichier chiffré lu, ou null si c'est une sauvegarde ordinaire. */
    static JSONObject closed(String file) {
        try {
            JSONObject o = new JSONObject(file);
            return "chiffre".equals(o.optString("nisshin")) && o.optInt("version") == 1 ? o : null;
        } catch (JSONException e) {
            return null;
        }
    }

    /** Un mot de passe faux ou un fichier modifié déclenchent la même erreur : GCM vérifie les deux. */
    static String open(JSONObject file, byte[] key) throws GeneralSecurityException, JSONException {
        return open(file, new SecretKeySpec(key, "AES"));
    }

    static String open(JSONObject file, SecretKey key) throws GeneralSecurityException, JSONException {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, bytes(file.getString("iv"))));
        return new String(cipher.doFinal(bytes(file.getString("donnees"))), StandardCharsets.UTF_8);
    }

    static String text(byte[] b) {
        return Base64.encodeToString(b, Base64.NO_WRAP);
    }

    static byte[] bytes(String s) {
        return Base64.decode(s, Base64.NO_WRAP);
    }
}
