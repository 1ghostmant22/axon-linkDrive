import React, { useState, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import apiClient from '../../api/client';

const WELCOME = {
  id: 'welcome',
  role: 'bot',
  text: 'Bonjour ! 👋 Je suis l\'assistant Axon Link Drive.\n\nComment puis-je vous aider ?',
  suggestions: ['Comment ça marche ?', 'Les prix', 'Devenir chauffeur', 'Support'],
  createdAt: new Date().toISOString(),
};

const BotBubble = ({ msg, onSuggestion }) => (
  <View style={{ alignSelf: 'flex-start', maxWidth: '85%', marginBottom: 12 }}>
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
      <View style={{
        width: 30, height: 30, borderRadius: 15, backgroundColor: '#E8593C20',
        alignItems: 'center', justifyContent: 'center', marginBottom: 4,
      }}>
        <Text style={{ fontSize: f(14) }}>🤖</Text>
      </View>
      <View style={{
        backgroundColor: '#2D2D4E', borderRadius: 18, borderTopLeftRadius: 4,
        paddingHorizontal: 14, paddingVertical: 10, flex: 1,
      }}>
        <Text style={{ color: 'white', fontSize: f(14), lineHeight: 21 }}>{msg.text}</Text>
      </View>
    </View>
    {msg.suggestions?.length > 0 && (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8, marginLeft: 38 }}>
        {msg.suggestions.map(s => (
          <TouchableOpacity
            key={s}
            onPress={() => onSuggestion(s)}
            style={{
              backgroundColor: '#E8593C15', borderWidth: 1, borderColor: '#E8593C40',
              borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7,
            }}
          >
            <Text style={{ color: '#E8593C', fontSize: f(12), fontWeight: '500' }}>{s}</Text>
          </TouchableOpacity>
        ))}
      </View>
    )}
  </View>
);

const UserBubble = ({ msg }) => (
  <View style={{ alignSelf: 'flex-end', maxWidth: '78%', marginBottom: 10 }}>
    <View style={{
      backgroundColor: '#E8593C', borderRadius: 18, borderTopRightRadius: 4,
      paddingHorizontal: 14, paddingVertical: 10,
    }}>
      <Text style={{ color: 'white', fontSize: f(14) }}>{msg.text}</Text>
    </View>
  </View>
);

export default function ChatbotScreen({ navigation }) {
  const [messages, setMessages] = useState([WELCOME]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const flatListRef = useRef(null);
  let counter = useRef(1);

  const sendMessage = async (input) => {
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const userMsg = { id: `user-${counter.current++}`, role: 'user', text: trimmed, createdAt: new Date().toISOString() };
    setMessages(prev => [...prev, userMsg]);
    setText('');
    setLoading(true);

    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);

    try {
      const res = await apiClient.post('/chatbot/ask', { message: trimmed });
      const botMsg = {
        id: `bot-${counter.current++}`,
        role: 'bot',
        text: res.data.answer,
        suggestions: res.data.suggestions,
        createdAt: new Date().toISOString(),
      };
      setMessages(prev => [...prev, botMsg]);
    } catch {
      setMessages(prev => [...prev, {
        id: `bot-err-${counter.current++}`,
        role: 'bot',
        text: 'Désolé, une erreur est survenue. Réessayez.',
        suggestions: ['Comment ça marche ?', 'Support'],
        createdAt: new Date().toISOString(),
      }]);
    } finally {
      setLoading(false);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 200);
    }
  };

  return (
    <ScreenLayout navigation={navigation} title="Assistant IA" bgColor="#1A1A2E" noHeader={true}>
      {/* Header */}
      <View style={{
        flexDirection: 'row', alignItems: 'center', padding: 16,
        borderBottomWidth: 1, borderBottomColor: '#2D2D4E',
      }}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginRight: 14 }}>
          <Text style={{ color: '#8A8A9A', fontSize: f(22) }}>←</Text>
        </TouchableOpacity>
        <View style={{
          width: 36, height: 36, borderRadius: 18, backgroundColor: '#E8593C20',
          alignItems: 'center', justifyContent: 'center', marginRight: 12,
        }}>
          <Text style={{ fontSize: f(18) }}>🤖</Text>
        </View>
        <View>
          <Text style={{ color: 'white', fontWeight: '600', fontSize: f(15) }}>Assistant Axon Link</Text>
          <Text style={{ color: '#22C55E', fontSize: f(11) }}>Toujours disponible</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <FlatList
          style={{ flex: 1 }}
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) =>
            item.role === 'bot'
              ? <BotBubble msg={item} onSuggestion={sendMessage} />
              : <UserBubble msg={item} />
          }
          contentContainerStyle={{ padding: 16, flexGrow: 1 }}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
        />

        {/* Typing indicator */}
        {loading && (
          <View style={{ paddingHorizontal: 16, paddingBottom: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: '#E8593C20', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: f(14) }}>🤖</Text>
              </View>
              <View style={{ backgroundColor: '#2D2D4E', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10 }}>
                <ActivityIndicator size="small" color="#E8593C" />
              </View>
            </View>
          </View>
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
            placeholder="Posez votre question..."
            placeholderTextColor="#8A8A9A"
            value={text}
            onChangeText={setText}
            onSubmitEditing={() => sendMessage(text)}
            returnKeyType="send"
          />
          <TouchableOpacity
            onPress={() => sendMessage(text)}
            disabled={!text.trim() || loading}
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
