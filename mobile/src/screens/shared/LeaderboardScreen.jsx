import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import apiClient from '../../api/client';

const RANK_COLORS = { 1: '#F5A623', 2: '#B4B2A9', 3: '#CD7F32' };
const RANK_EMOJI  = { 1: '🥇', 2: '🥈', 3: '🥉' };

const StarBar = ({ rating }) => {
  const filled = Math.round(rating);
  return (
    <Text className="text-xs">
      {Array.from({ length: 5 }, (_, i) => i < filled ? '⭐' : '☆').join('')}
    </Text>
  );
};

export default function LeaderboardScreen({ navigation }) {
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiClient.get('/reviews/leaderboard');
        if (res.success) setDrivers(res.data);
      } finally { setLoading(false); }
    })();
  }, []);

  const renderDriver = ({ item }) => {
    const isTop3 = item.rank <= 3;
    return (
      <TouchableOpacity
        className={`flex-row items-center p-4 mb-2 rounded-2xl ${isTop3 ? 'bg-secondary-light border border-accent/30' : 'bg-secondary-light'}`}
        onPress={() => navigation.navigate('DriverProfile', { driverId: item.id })}
      >
        {/* Rang */}
        <View className="w-10 items-center mr-3">
          {isTop3
            ? <Text className="text-2xl">{RANK_EMOJI[item.rank]}</Text>
            : <Text className="text-muted text-base font-bold">#{item.rank}</Text>
          }
        </View>

        {/* Avatar */}
        <View className="w-12 h-12 rounded-full bg-secondary mr-3 items-center justify-center overflow-hidden">
          {item.avatar
            ? <Image source={{ uri: item.avatar }} className="w-12 h-12 rounded-full" />
            : <Text className="text-white text-lg font-bold">{item.name?.[0]?.toUpperCase()}</Text>
          }
        </View>

        {/* Infos */}
        <View className="flex-1">
          <View className="flex-row items-center gap-2 mb-0.5">
            <Text className="text-white font-bold">{item.name}</Text>
            {item.hasActiveSub && (
              <View className="bg-primary/20 px-2 py-0.5 rounded-full">
                <Text className="text-primary text-xs">Abonné</Text>
              </View>
            )}
          </View>
          <StarBar rating={item.rating} />
          <Text className="text-muted text-xs mt-0.5">
            {item.totalTrips} courses · {item.reviewCount} avis
            {item.topTag && ` · ${item.topTag}`}
          </Text>
          {item.vehicle && (
            <Text className="text-muted text-xs">{item.vehicle.type} · {item.vehicle.brand} {item.vehicle.model}</Text>
          )}
        </View>

        {/* Note */}
        <View className="items-end">
          <Text className={`text-2xl font-bold ${isTop3 ? 'text-accent' : 'text-white'}`}>
            {item.rating.toFixed(1)}
          </Text>
          <Text className="text-muted text-xs">/ 5.0</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-secondary px-4 pt-4">
      <Text className="text-white text-xl font-bold mb-1">🏆 Meilleurs Chauffeurs</Text>
      <Text className="text-muted text-sm mb-4">Classés par note et nombre de courses</Text>

      {loading
        ? <ActivityIndicator size="large" color="#E8593C" style={{ marginTop: 40 }} />
        : (
          <FlatList
            data={drivers}
            keyExtractor={(item) => item.id}
            renderItem={renderDriver}
            ListEmptyComponent={<Text className="text-muted text-center py-12">Aucun chauffeur disponible</Text>}
          />
        )
      }
    </SafeAreaView>
  );
}
