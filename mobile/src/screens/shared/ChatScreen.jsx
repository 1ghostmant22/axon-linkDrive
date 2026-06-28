import React, { useEffect, useState, useRef, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import apiClient from '../../api/client';
import { getSocket } from '../../services/socket.service';
import { useAuthStore } from '../../store/auth.store';

const formatTime = (date) =>
  new Date(date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

const MessageBubble = ({ msg, isOwn }) => (
  <View style={{
    alignSelf: isOwn ? 'flex-end' : 'flex-start',
    maxWidth: '78%',
    marginBottom: 8,
  }}>
    {!isOwn && (
      <Text style={{ color: '#8A8A9A', fontSize: 11, marginBottom: 3, marginLeft: 4 }}>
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
      <Text style={{ color: 'white', fontSize: 14, lineHeight: 20 }}>{msg.text}</Text>
    </View>
    <Text style={{
      color: '#6b6b80',
      fontSize: 10,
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
    apiClient.get(`/chat/${rideId}/messages`)
      .then(res => {
        if (res.success) setMessages(res.data);
      })
      .finally(() => setLoading(false));

    // Écouter les nouveaux messages
    const socket = getSocket();
    if (socket) {
      socket.emit('ride:join', { rideId });
      socket.on('chat:message', addMessage);
    }

    return () => { socket?.off('chat:message', addMessage); };
  }, [rideId]);

  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setText('');

    const socket = getSocket();
    if (socket?.connected) {
      socket.emit('chat:send', { rideId, text: trimmed });
    } else {
      try {
        await apiClient.post(`/chat/${rideId}/messages`, { text: trimmed });
      } catch (err) {
        setText(trimmed);
      }
    }
    setSending(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#1A1A2E' }} edges={['top']}>
      {/* Header */}
      <View style={{
        flexDirection: 'row', alignItems: 'center', padding: 16,
        borderBottomWidth: 1, borderBottomColor: '#2D2D4E',
      }}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginRight: 14 }}>
          <Text style={{ color: '#8A8A9A', fontSize: 22 }}>←</Text>
        </TouchableOpacity>
        <View style={{
          width: 36, height: 36, borderRadius: 18, backgroundColor: '#E8593C20',
          alignItems: 'center', justifyContent: 'center', marginRight: 12,
        }}>
          <Text style={{ color: '#E8593C', fontWeight: 'bold', fontSize: 16 }}>
            {otherName?.[0]?.toUpperCase() || '?'}
          </Text>
        </View>
        <View>
          <Text style={{ color: 'white', fontWeight: '600', fontSize: 15 }}>{otherName}</Text>
          <Text style={{ color: '#22C55E', fontSize: 11 }}>En ligne</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        {/* Messages */}
        {loading ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <ActivityIndicator color="#E8593C" />
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <MessageBubble msg={item} isOwn={item.senderId === user?.id} />
            )}
            contentContainerStyle={{ padding: 16, flexGrow: 1, justifyContent: messages.length === 0 ? 'center' : undefined }}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
            ListEmptyComponent={
              <View style={{ alignItems: 'center' }}>
                <Text style={{ fontSize: 40, marginBottom: 8 }}>💬</Text>
                <Text style={{ color: '#8A8A9A', textAlign: 'center', fontSize: 14 }}>
                  Envoyez un message à {otherName}
                </Text>
              </View>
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
              paddingHorizontal: 18, paddingVertical: 12, color: 'white', fontSize: 14,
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
            <Text style={{ color: 'white', fontSize: 18 }}>➤</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
