package com.smartfarming.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject

private val Forest = Color(0xFF07180E)
private val Leaf = Color(0xFF38B56B)
private val SoftLeaf = Color(0xFF123B25)
private const val API_BASE = "http://10.0.2.2:8000"

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { SmartFarmingApp() }
    }
}

@Composable
private fun SmartFarmingApp() {
    var screen by remember { mutableStateOf("home") }
    var loggedIn by remember { mutableStateOf(false) }
    var userName by remember { mutableStateOf("") }

    MaterialTheme {
        Surface(modifier = Modifier.fillMaxSize(), color = Forest) {
            when (screen) {
                "login" -> AuthScreen(
                    onSuccess = { name ->
                        loggedIn = true
                        userName = name
                        screen = "home"
                    },
                    onHome = { screen = "home" }
                )
                "recommend" -> {
                    if (loggedIn) RecommendationScreen(onHome = { screen = "home" })
                    else AuthScreen(onSuccess = { name -> loggedIn = true; userName = name; screen = "recommend" }, onHome = { screen = "home" })
                }
                else -> HomeScreen(
                    userName = userName,
                    loggedIn = loggedIn,
                    onLogin = { screen = "login" },
                    onRecommend = { screen = if (loggedIn) "recommend" else "login" }
                )
            }
        }
    }
}

@Composable
private fun HomeScreen(
    userName: String,
    loggedIn: Boolean,
    onLogin: () -> Unit,
    onRecommend: () -> Unit
) {
    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(18.dp)
    ) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Column {
                Text("SMART FARMING", color = Leaf, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                Text("Smart Farming", color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold)
            }
            OutlinedButton(onClick = onLogin, colors = ButtonDefaults.outlinedButtonColors(contentColor = Leaf)) {
                Text(if (loggedIn) userName else "Login")
            }
        }

        Spacer(Modifier.height(22.dp))
        Text("Grow smarter.\nHarvest better.", color = Color.White, fontSize = 40.sp, lineHeight = 44.sp, fontWeight = FontWeight.Bold)
        Text(
            "Make confident crop decisions with live weather, soil intelligence, and AI built for your field.",
            color = Color(0xFFB5C9BC),
            fontSize = 17.sp,
            lineHeight = 25.sp
        )
        Button(onClick = onRecommend, colors = ButtonDefaults.buttonColors(containerColor = Leaf), modifier = Modifier.fillMaxWidth()) {
            Text("Start Recommendation", color = Forest, fontWeight = FontWeight.Bold)
        }

        Card(colors = CardDefaults.cardColors(containerColor = SoftLeaf), modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Field intelligence", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                Text("Use soil parameters and current conditions to choose a crop with confidence.", color = Color(0xFFB5C9BC))
            }
        }

        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
            Metric("22", "Crops")
            Metric("7", "Parameters")
            Metric("AI", "Guidance")
        }
    }
}

@Composable
private fun Metric(value: String, label: String) {
    Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF0E2A1A)), modifier = Modifier.weight(1f)) {
        Column(modifier = Modifier.padding(14.dp)) {
            Text(value, color = Leaf, fontSize = 22.sp, fontWeight = FontWeight.Bold)
            Text(label, color = Color(0xFFB5C9BC), fontSize = 12.sp)
        }
    }
}

@Composable
private fun AuthScreen(onSuccess: (String) -> Unit, onHome: () -> Unit) {
    var name by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var message by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()

    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text("SMART FARMING", color = Leaf, fontSize = 12.sp, fontWeight = FontWeight.Bold)
        Text("Welcome to Smart Farming", color = Color.White, fontSize = 30.sp, fontWeight = FontWeight.Bold)
        Text("Sign in to use crop recommendations and field history.", color = Color(0xFFB5C9BC))
        Spacer(Modifier.height(12.dp))
        OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Name / Username") }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(value = password, onValueChange = { password = it }, label = { Text("Password") }, modifier = Modifier.fillMaxWidth())
        Button(
            onClick = {
                scope.launch {
                    message = "Connecting..."
                    val result = Api.login(name, password)
                    if (result.first) onSuccess(result.second) else message = result.second
                }
            },
            colors = ButtonDefaults.buttonColors(containerColor = Leaf),
            modifier = Modifier.fillMaxWidth()
        ) { Text("Login", color = Forest, fontWeight = FontWeight.Bold) }
        if (message.isNotEmpty()) Text(message, color = Color(0xFFFFB4AB))
        OutlinedButton(onClick = onHome, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.outlinedButtonColors(contentColor = Leaf)) { Text("Back to Home") }
    }
}

@Composable
private fun RecommendationScreen(onHome: () -> Unit) {
    val fields = remember { mutableStateOf(mapOf("N" to "", "P" to "", "K" to "", "temperature" to "", "humidity" to "", "ph" to "", "rainfall" to "")) }
    var result by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val labels = listOf("N" to "Nitrogen", "P" to "Phosphorus", "K" to "Potassium", "temperature" to "Temperature", "humidity" to "Humidity", "ph" to "Soil pH", "rainfall" to "Rainfall")

    Column(modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("Field Parameters", color = Color.White, fontSize = 28.sp, fontWeight = FontWeight.Bold)
            OutlinedButton(onClick = onHome, colors = ButtonDefaults.outlinedButtonColors(contentColor = Leaf)) { Text("Home") }
        }
        Text("Enter your soil and weather values.", color = Color(0xFFB5C9BC))
        labels.forEach { (key, label) ->
            OutlinedTextField(
                value = fields.value[key].orEmpty(),
                onValueChange = { fields.value = fields.value + (key to it) },
                label = { Text(label) },
                modifier = Modifier.fillMaxWidth()
            )
        }
        Button(
            onClick = {
                scope.launch {
                    result = Api.predict(fields.value)
                }
            },
            colors = ButtonDefaults.buttonColors(containerColor = Leaf),
            modifier = Modifier.fillMaxWidth()
        ) { Text("Recommend Crop", color = Forest, fontWeight = FontWeight.Bold) }
        if (result.isNotEmpty()) {
            Card(colors = CardDefaults.cardColors(containerColor = SoftLeaf), modifier = Modifier.fillMaxWidth()) {
                Text(result, color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(20.dp))
            }
        }
    }
}

private object Api {
    private val client = OkHttpClient()
    private val jsonType = "application/json; charset=utf-8".toMediaType()

    suspend fun login(name: String, password: String): Pair<Boolean, String> = withContext(Dispatchers.IO) {
        try {
            val body = JSONObject().put("name", name).put("password", password).toString().toRequestBody(jsonType)
            val response = client.newCall(Request.Builder().url("$API_BASE/api/login").post(body).build()).execute()
            val text = response.body?.string().orEmpty()
            if (response.isSuccessful) true to JSONObject(text).optString("name", name) else false to "Login failed"
        } catch (error: Exception) { false to "Cannot connect to backend" }
    }

    suspend fun predict(values: Map<String, String>): String = withContext(Dispatchers.IO) {
        try {
            val json = JSONObject()
            values.forEach { (key, value) -> json.put(key, value.toDoubleOrNull() ?: 0.0) }
            val body = json.toString().toRequestBody(jsonType)
            val response = client.newCall(Request.Builder().url("$API_BASE/api/predict").post(body).build()).execute()
            if (response.isSuccessful) {
                val data = JSONObject(response.body?.string().orEmpty())
                "Recommended: ${data.optString("crop", "Unknown")} (${(data.optDouble("confidence") * 100).toInt()}% confidence)"
            } else "Prediction failed"
        } catch (error: Exception) { "Cannot connect to backend" }
    }
}
