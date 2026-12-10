import streamlit as st

# Tiêu đề của ứng dụng
st.title("Ứng dụng Streamlit Đầu Tiên")

# Dòng chữ hiển thị trên giao diện
st.write("Chào mừng bạn đến với ứng dụng web tạo bằng Streamlit!")

# Tạo một ô nhập liệu đơn giản
name = st.text_input("Nhập tên của bạn:")
if name:
    st.success(f"Xin chào {name}!")
