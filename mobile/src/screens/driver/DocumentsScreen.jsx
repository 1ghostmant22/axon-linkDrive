import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, FlatList, ActivityIndicator } from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import * as ImagePicker from 'expo-image-picker';
import apiClient from '../../api/client';
import { notify } from '../../utils/webAlert';

const DOC_TYPES = [
  { key: 'LICENSE', label: 'Permis de conduire', icon: '🪪' },
  { key: 'INSURANCE', label: 'Assurance', icon: '🛡️' },
  { key: 'VEHICLE_REGISTRATION', label: 'Carte grise', icon: '📋' },
  { key: 'ID_CARD', label: 'Pièce d\'identité', icon: '🆔' },
];

const STATUS_STYLES = {
  PENDING:  { label: 'En attente', color: '#F5A623', bg: '#F5A62320' },
  APPROVED: { label: 'Approuvé', color: '#22C55E', bg: '#22C55E20' },
  REJECTED: { label: 'Refusé', color: '#E74C3C', bg: '#E74C3C20' },
};

export default function DocumentsScreen({ navigation }) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(null);

  const fetchDocuments = async () => {
    try {
      const res = await apiClient.get('/documents');
      if (res.success) setDocuments(res.data);
    } catch {} finally { setLoading(false); }
  };

  useEffect(() => { fetchDocuments(); }, []);

  const getDocStatus = (type) => {
    const doc = documents.find(d => d.type === type);
    if (!doc) return null;
    return doc;
  };

  const handleUpload = async (type) => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      notify('Permission refusée', 'Autorisez l\'accès à la galerie dans les paramètres.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    if (result.canceled) return;

    setUploading(type);
    try {
      const asset = result.assets[0];
      const formData = new FormData();
      formData.append('type', type);
      formData.append('file', {
        uri: asset.uri,
        type: asset.mimeType || 'image/jpeg',
        name: `doc_${type}_${Date.now()}.jpg`,
      });
      const res = await apiClient.post('/documents', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.success) {
        setDocuments(prev => [res.data, ...prev.filter(d => d.type !== type)]);
        notify('✅ Document envoyé', 'Votre document est en cours de vérification', 'success');
      }
    } catch (err) { notify('Erreur', err?.message || 'Impossible d\'envoyer le document.'); }
    finally { setUploading(null); }
  };

  return (
    <ScreenLayout navigation={navigation} title="Mes Documents" bgColor="#1A1A2E">
      <View style={{ padding: 16, flex: 1 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={{ color: '#E8593C', fontSize: f(16) }}>← Retour</Text>
          </TouchableOpacity>
        </View>
        <Text style={{ color: 'white', fontSize: f(22), fontWeight: 'bold', marginBottom: 4 }}>Mes documents</Text>
        <Text style={{ color: '#8A8A9A', fontSize: f(13), marginBottom: 20 }}>
          Soumettez vos documents pour la vérification
        </Text>

        {loading ? (
          <ActivityIndicator size="large" color="#E8593C" style={{ marginTop: 40 }} />
        ) : (
          <FlatList
            style={{ flex: 1 }}
            data={DOC_TYPES}
            keyExtractor={item => item.key}
            renderItem={({ item }) => {
              const doc = getDocStatus(item.key);
              const st = doc ? STATUS_STYLES[doc.status] : null;
              const canUpload = !doc || doc.status === 'REJECTED';

              return (
                <View style={{ backgroundColor: '#2D2D4E', borderRadius: 14, padding: 16, marginBottom: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                    <Text style={{ fontSize: f(28), marginRight: 12 }}>{item.icon}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: 'white', fontWeight: '600', fontSize: f(15) }}>{item.label}</Text>
                      {st && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                          <View style={{ backgroundColor: st.bg, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 3 }}>
                            <Text style={{ color: st.color, fontSize: f(11), fontWeight: '600' }}>{st.label}</Text>
                          </View>
                          {doc.status === 'APPROVED' && doc.expiresAt && (
                            <Text style={{ color: '#8A8A9A', fontSize: f(11), marginLeft: 8 }}>
                              Expire le {new Date(doc.expiresAt).toLocaleDateString('fr-FR')}
                            </Text>
                          )}
                        </View>
                      )}
                      {doc?.status === 'REJECTED' && doc.rejectReason && (
                        <Text style={{ color: '#E74C3C', fontSize: f(11), marginTop: 4 }}>
                          Motif : {doc.rejectReason}
                        </Text>
                      )}
                    </View>
                  </View>
                  {canUpload && (
                    <TouchableOpacity
                      onPress={() => handleUpload(item.key)}
                      disabled={uploading === item.key}
                      style={{
                        backgroundColor: '#E8593C', borderRadius: 10, paddingVertical: 12, alignItems: 'center',
                        opacity: uploading === item.key ? 0.6 : 1,
                      }}>
                      <Text style={{ color: 'white', fontWeight: 'bold', fontSize: f(13) }}>
                        {uploading === item.key ? 'Envoi en cours...' : doc ? '🔄 Renvoyer' : '📤 Envoyer le document'}
                      </Text>
                    </TouchableOpacity>
                  )}
                  {doc?.status === 'PENDING' && (
                    <View style={{ backgroundColor: '#F5A62315', borderRadius: 10, padding: 10, marginTop: 8, alignItems: 'center' }}>
                      <Text style={{ color: '#F5A623', fontSize: f(12) }}>⏳ En cours de vérification par l'admin</Text>
                    </View>
                  )}
                </View>
              );
            }}
          />
        )}
      </View>
    </ScreenLayout>
  );
}
