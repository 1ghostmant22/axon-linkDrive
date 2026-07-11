import React, { useEffect, useState, useRef, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { f } from '../../theme/fonts';
import apiClient from '../../api/client';
import { getSocket } from '../../services/socket.service';
import { useAuthStore } from '../../store/auth.store';
import ScreenLayout from '../../components/ScreenLayout';
import { notify } from '../../utils/webAlert';

const formatTime = (date) =>
  new Date(date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

const MessageBubble = ({ msg, isOwn }) => (
  <View style={{
    alignSelf: isOwn ? 'flex-end' : 'flex-start',
    maxWidth: '78%',
    marginBottom: 8,
  }}>
    {!isOwn && (
      <Text style={{ color: '#8A8A9A', fontSize: f(11), marginBottom: 3, marginLeft: 4 }}>
        {msg.sender?.name}
      </Text>
    )}
    <View style={{
      backgroundColor: isOwn ? '#E8593C' : '#2D2D4E',
      borderRadius: 18,
      borderTopRightRadius: isOwn ? 4 : 18,
      borderTopLeftRadius: isOwn ? 18 : 4,
      paddingHorizontal: 14,
      paddingVertical: 10,
    }}>
      <Text style={{ color: 'white', fontSize: f(14), lineHeight: 20 }}>{msg.text}</Text>
    </View>
    <Text style={{
      color: '#6b6b80',
      fontSize: f(10),
      marginTop: 3,
      alignSelf: isOwn ? 'flex-end' : 'flex-start',
      marginHorizontal: 4,
    }}>
      {formatTime(msg.createdAt)}
    </Text>
  </View>
);

export default function ChatScreen({ navigation, route }) {
  const { user } = useAuthStore();
  const rideId = route.params?.rideId;
  const otherName = route.params?.otherName || 'Interlocuteur';

  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(false);
  const flatListRef = useRef(null);

  const addMessage = useCallback((msg) => {
    setMessages(prev => {
      if (prev.find(m => m.id === msg.id)) return prev;
      return [...prev, msg];
    });
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
  }, []);

  useEffect(() => {
    // Charger l'historique
    setError(false);
    apiClient.get(`/chat/${rideId}/messages`)
      .then(res => {
        if (res.success) setMessages(res.data);
        else setError(true);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));

    // Rejoindre la room et écouter les nouveaux messages
    const socket = getSocket();
    const onReconnect = () => socket?.emit('ride:join', { rideId });
    if (socket) {
      socket.emit('ride:join', { rideId });
      socket.on('chat:message', addMessage);
      socket.on('connect', onReconnect);
    }

    return () => {
      socket?.off('chat:message', addMessage);
      socket?.off('connect', onReconnect);
    };
  }, [rideId]);

  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setText('');

    const socket = getSocket();
    if (socket?.connected) {
      socket.emit('chat:send', { rideId, text: trimmed });
      // Le backend émet chat:message à la room → addMessage sera appelé
    } else {
      try {
        const res = await apiClient.post(`/chat/${rideId}/messages`, { text: trimmed });
        if (res.success) addMessage(res.data);
      } catch (e) {
        setText(trimmed);
        notify('Erreur', e?.message || 'Impossible d\'envoyer le message.');
      }
    }
    setSending(false);
  };

  return (
    <ScreenLayout navigation={navigation} title={otherName} bgColor="#1A1A2E">
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        {/* Messages */}
        {loading ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <ActivityIndicator color="#E8593C" />
          </View>
        ) : (
          <FlatList
            style={{ flex: 1 }}
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <MessageBubble msg={item} isOwn={item.senderId === user?.id} />
            )}
            contentContainerStyle={{ padding: 16, flexGrow: 1, justifyContent: messages.length === 0 ? 'center' : undefined }}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
            ListEmptyComponent={
              error ? (
                <View style={{ alignItems: 'center' }}>
                  <Text style={{ fontSize: f(40), marginBottom: 8 }}>📡</Text>
                  <Text style={{ color: 'white', fontWeight: '600', fontSize: f(15), marginBottom: 4 }}>Connexion impossible</Text>
                  <Text style={{ color: '#8A8A9A', textAlign: 'center', fontSize: f(13) }}>
                    Impossible de charger la conversation.
                  </Text>
                </View>
              ) : (
                <View style={{ alignItems: 'center' }}>
                  <Text style={{ fontSize: f(40), marginBottom: 8 }}>💬</Text>
                  <Text style={{ color: '#8A8A9A', textAlign: 'center', fontSize: f(14) }}>
                    Envoyez un message à {otherName}
                  </Text>
                </View>
              )
            }
          />
        )}

        {/* Input */}
        <View style={{
          flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10,
          borderTopWidth: 1, borderTopColor: '#2D2D4E', backgroundColor: '#1A1A2E',
        }}>
          <TextInput
            style={{
              flex: 1, backgroundColor: '#2D2D4E', borderRadius: 24,
              paddingHorizontal: 18, paddingVertical: 12, color: 'white', fontSize: f(14),
            }}
            placeholder="Écrire un message..."
            placeholderTextColor="#8A8A9A"
            value={text}
            onChangeText={setText}
            multiline
            maxLength={500}
            onSubmitEditing={handleSend}
            returnKeyType="send"
          />
          <TouchableOpacity
            onPress={handleSend}
            disabled={!text.trim() || sending}
            style={{
              width: 44, height: 44, borderRadius: 22,
              backgroundColor: text.trim() ? '#E8593C' : '#2D2D4E',
              alignItems: 'center', justifyContent: 'center',
            }}
          >
            <Text style={{ color: 'white', fontSize: f(18) }}>➤</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </ScreenLayout>
  );
}
