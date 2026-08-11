import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import SignUpScreen from '../screens/SignUpScreen';
import LoginScreen from '../screens/LoginScreen';
import FarmerDashboardScreen from '../screens/FarmerDashboardScreen';
import AdminDashboardScreen from '../screens/AdminDashboardScreen';
import SensorChartsScreen from '../screens/SensorChartsScreen';

const Stack = createNativeStackNavigator();

export default function RootNavigator() {
  return (
    <Stack.Navigator initialRouteName="SignUp" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="SignUp" component={SignUpScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="FarmerDashboard" component={FarmerDashboardScreen} />
      <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} />
      <Stack.Screen name="SensorCharts" component={SensorChartsScreen} />
    </Stack.Navigator>
  );
}
